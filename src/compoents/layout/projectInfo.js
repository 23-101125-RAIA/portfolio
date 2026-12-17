import { supabase } from '../../supabaseClient';
import { loadImage } from './frameAnalysis';
import { sbImg } from '../../utils/supabaseImage';

const IMAGE_BUCKET = 'projects';
const IMAGE_COUNT = 8;
const THUMB_W = 480;
const THUMB_H = 363;
const VIDEO_PATTERN = /\.(mp4|webm|mov|m4v|ogv|ogg|avi|mkv|m3u8)(\?|#|$)|^data:video|\/video\//i;
const FIELDS =
  'project_id, title, slug, description, image_url, project_details (*, project_detail_tools (tool_id, tools (tool_id, tool_name, icon_url, display_order)))';

const resolveImage = (value) => {
  if (!value) return null;
  if (/^(https?:|data:|blob:|\/)/.test(value)) return value;
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(value).data.publicUrl;
};

const stripNumber = (title) => (title || '').replace(/^\s*\d+\s*\/\s*/, '');

const normalize = (title) =>
  stripNumber(title)
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();

const splitList = (value) =>
  (value || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

const toColor = (value) => {
  const clean = value.replace('#', '');
  return /^[0-9a-f]{3,8}$/i.test(clean) ? `#${clean}` : null;
};

const extractTools = (detail) => {
  const rows = Array.isArray(detail.project_detail_tools) ? detail.project_detail_tools : [];
  const seen = new Set();
  return rows
    .map((row) => (Array.isArray(row.tools) ? row.tools[0] : row.tools))
    .filter((tool) => {
      if (!tool || seen.has(tool.tool_id)) return false;
      seen.add(tool.tool_id);
      return true;
    })
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
};

const fetchOne = async (column, value) => {
  const { data } = await supabase.from('projects').select(FIELDS).eq(column, value).limit(1);
  return data && data[0] ? data[0] : null;
};

const fetchByTitle = async (title) => {
  const name = stripNumber(title).trim();
  if (!name) return null;
  const pattern = `%${name.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  const { data } = await supabase.from('projects').select(FIELDS).ilike('title', pattern).limit(5);
  if (!data || !data.length) return null;
  const wanted = normalize(title);
  return data.find((project) => normalize(project.title) === wanted) || data[0];
};

const fetchGalleryRow = async (id) => {
  const { data } = await supabase.from('gallery').select('*').eq('gallery_id', id).maybeSingle();
  return data || null;
};

const findProject = async (item) => {
  const row = await fetchGalleryRow(item.gallery_id).catch(() => null);

  if (row && row.project_id != null) {
    const byId = await fetchOne('project_id', row.project_id);
    if (byId) return byId;
  }

  const slug = row && (row.slug || row.project_slug);
  if (slug) {
    const bySlug = await fetchOne('slug', slug);
    if (bySlug) return bySlug;
  }

  if (item.image_url) {
    const byImage = await fetchOne('image_url', item.image_url);
    if (byImage) return byImage;
  }

  return fetchByTitle(item.title);
};

const build = (project) => {
  const detail = (Array.isArray(project.project_details) ? project.project_details[0] : project.project_details) || {};
  const shots = Array.from({ length: IMAGE_COUNT }, (_, i) => resolveImage(detail[`image_${i + 1}_url`]))
    .filter(Boolean)
    .filter((url) => !VIDEO_PATTERN.test(url))
    .map((url) => sbImg(url, 640));

  return {
    status: 'ready',
    name: stripNumber(project.title),
    summary: detail.executive_summary || project.description || '',
    palette: splitList(detail.color_palette).map(toColor).filter(Boolean).slice(0, 8),
    tools: extractTools(detail)
      .map((tool) => tool.tool_name)
      .filter(Boolean)
      .slice(0, 4),
    shots: shots.slice(0, 3),
  };
};

const infoCache = new Map();

export const loadProjectInfo = (item) => {
  if (infoCache.has(item.gallery_id)) return infoCache.get(item.gallery_id);

  const request = (async () => {
    const project = await findProject(item);
    return project ? build(project) : { status: 'missing' };
  })();

  infoCache.set(item.gallery_id, request);
  request.catch(() => infoCache.delete(item.gallery_id));
  return request;
};

const thumbCache = new Map();

const loadThumb = (src) => {
  if (thumbCache.has(src)) return thumbCache.get(src);

  const request = loadImage(src)
    .then((image) => {
      const canvas = document.createElement('canvas');
      canvas.width = THUMB_W;
      canvas.height = THUMB_H;
      const ctx = canvas.getContext('2d');
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      const scale = Math.max(THUMB_W / width, THUMB_H / height);
      const dw = width * scale;
      const dh = height * scale;
      ctx.drawImage(image, (THUMB_W - dw) / 2, (THUMB_H - dh) / 2, dw, dh);
      return canvas;
    })
    .catch(() => {
      thumbCache.delete(src);
      return null;
    });

  thumbCache.set(src, request);
  return request;
};

const cardCache = new Map();
const cardReady = new Map();

export const getCardIfReady = (item) => cardReady.get(item.gallery_id) || null;

export const loadProjectCard = (item) => {
  if (cardCache.has(item.gallery_id)) return cardCache.get(item.gallery_id);

  const request = (async () => {
    const info = await loadProjectInfo(item);
    const thumbs = info.status === 'ready' ? await Promise.all(info.shots.map(loadThumb)) : [];
    const card = { info, thumbs };
    cardReady.set(item.gallery_id, card);
    return card;
  })();

  cardCache.set(item.gallery_id, request);
  request.catch(() => cardCache.delete(item.gallery_id));
  return request;
};

const whenIdle = (task) => {
  if (typeof window !== 'undefined' && window.requestIdleCallback) {
    window.requestIdleCallback(task, { timeout: 3000 });
  } else {
    setTimeout(task, 400);
  }
};

export const preloadProjects = (items) => {
  const queue = items.slice();
  let cancelled = false;

  const next = () => {
    if (cancelled || !queue.length) return;
    const item = queue.shift();
    loadProjectCard(item)
      .catch(() => {})
      .then(() => {
        if (!cancelled) setTimeout(() => whenIdle(next), 300);
      });
  };

  const start = setTimeout(() => whenIdle(next), 1500);

  return () => {
    cancelled = true;
    clearTimeout(start);
  };
};