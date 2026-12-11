import { supabase } from '../../supabaseClient';

const IMAGE_BUCKET = 'projects';
const IMAGE_COUNT = 8;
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

const cache = new Map();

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
  const shots = Array.from({ length: IMAGE_COUNT }, (_, i) => resolveImage(detail[`image_${i + 1}_url`])).filter(Boolean);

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

export const loadProjectInfo = async (item) => {
  if (cache.has(item.gallery_id)) return cache.get(item.gallery_id);

  const project = await findProject(item);
  const result = project ? build(project) : { status: 'missing' };
  cache.set(item.gallery_id, result);
  return result;
};