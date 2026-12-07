import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import './Details.css';
import '../genarel.css';
import { supabase } from '../supabaseClient';
import { sbImg } from '../utils/supabaseImage';

import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';

import clipImg from '../assets/imgs/clip.webp';
import sealImg from '../assets/imgs/wax-seal.webp';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';
import VintageButton from '../compoents/common/VintageButton';

const PROJECTS_PATH = '/projects';
const IMAGE_BUCKET = 'projects';
const IMAGE_COUNT = 8;
const CLOSE_DELAY = 520;
const PROJECT_FIELDS = 'project_id, title, slug, description, image_url';

const LINK_FIELDS = [
  ['live_url', 'Website'],
  ['behance_url', 'Behance'],
  ['github_url', 'Github'],
  ['figma_url', 'Figma'],
  ['youtube_url', 'YouTube'],
];

const buildRows = (count, ratios, width, gap, target) => {
  if (!count || !width) return [];
  const cap = target * 1.7;
  let best = null;
  for (let mask = 0; mask < 1 << (count - 1); mask += 1) {
    const rows = [];
    let current = [];
    for (let i = 0; i < count; i += 1) {
      current.push(i);
      if (i === count - 1 || mask & (1 << i)) {
        rows.push(current);
        current = [];
      }
    }
    let cost = 0;
    const built = rows.map((items) => {
      const sum = items.reduce((total, i) => total + ratios[i], 0);
      const fit = (width - gap * (items.length - 1)) / sum;
      cost += (fit - target) ** 2 * items.length;
      return { items, height: Math.min(fit, cap) };
    });
    if (!best || cost < best.cost) best = { cost, rows: built };
  }
  return best.rows;
};

const isVideo = (src) => /\.(mp4|webm|ogv|ogg|mov|m4v)(\?.*)?$/i.test(src || '');

const isPng = (src) => /\.(png|webp)(\?.*)?$/i.test(src || '');

const startMuted = (el) => {
  if (!el) return;
  el.muted = true;
  const attempt = el.play();
  if (attempt && attempt.catch) attempt.catch(() => {});
};

const startWithSound = (el) => {
  if (!el || el.dataset.started) return;
  el.dataset.started = '1';
  el.muted = false;
  el.volume = 1;
  const attempt = el.play();
  if (attempt && attempt.catch) {
    attempt.catch(() => {
      el.muted = true;
      el.play().catch(() => {});
    });
  }
};

const resolveImage = (value) => {
  if (!value) return null;
  if (/^(https?:|data:|blob:|\/)/.test(value)) return value;
  return sbImg(supabase.storage.from(IMAGE_BUCKET).getPublicUrl(value).data.publicUrl, 1600);
};

const stripNumber = (title) => (title || '').replace(/^\s*\d+\s*\/\s*/, '');

const splitLines = (value) =>
  (value || '')
    .split(/\r?\n|•/)
    .map((line) => line.replace(/^\s*[-*]\s*/, '').trim())
    .filter(Boolean);

const splitList = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const toColor = (value) => {
  const clean = value.replace('#', '');
  return /^[0-9a-f]{3,8}$/i.test(clean) ? `#${clean}` : null;
};

const pad = (n) => String(n).padStart(2, '0');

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

const fetchProject = async (slug) => {
  const { data, error } = await supabase
    .from('projects')
    .select(
      `${PROJECT_FIELDS}, project_details (*, project_detail_tools (tool_id, tools (tool_id, tool_name, icon_url, display_order)))`
    )
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const detail = Array.isArray(data.project_details) ? data.project_details[0] : data.project_details;
  return { ...data, detail: detail || {} };
};

const fetchSiblings = async (categorySlug) => {
  const fields = 'project_id, title, slug';

  if (!categorySlug) {
    const { data, error } = await supabase.from('projects').select(fields);
    if (error) throw error;
    return (data || []).sort((a, b) => a.project_id - b.project_id);
  }

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('category_id')
    .eq('slug', categorySlug)
    .maybeSingle();
  if (categoryError) throw categoryError;
  if (!category) return [];

  const { data, error } = await supabase
    .from('project_categories')
    .select(`projects (${fields})`)
    .eq('category_id', category.category_id);
  if (error) throw error;

  return (data || [])
    .map((row) => (Array.isArray(row.projects) ? row.projects[0] : row.projects))
    .filter(Boolean)
    .sort((a, b) => a.project_id - b.project_id);
};

const DrawnLoading = ({ label }) => (
  <div className="details-loading" role="status" aria-label={label}>
    <svg className="details-loading-svg" viewBox="0 0 300 70" aria-hidden="true">
      <text className="details-loading-text" x="150" y="50" textAnchor="middle">
        Loading
      </text>
    </svg>
  </div>
);

const Details = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [activeSlug, setActiveSlug] = useState(slug);
  const [searchParams] = useSearchParams();
  const category = searchParams.get('category');
  const [project, setProject] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [status, setStatus] = useState('loading');
  const [lightbox, setLightbox] = useState(null);
  const [direction, setDirection] = useState(0);
  const closeTimer = useRef(null);
  const [galleryEl, setGalleryEl] = useState(null);
  const [galleryWidth, setGalleryWidth] = useState(0);
  const [ratios, setRatios] = useState({});
  const [galleryVisible, setGalleryVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setLightbox(null);
    window.scrollTo(0, 0);

    Promise.all([fetchProject(activeSlug), fetchSiblings(category)])
      .then(([found, list]) => {
        if (cancelled) return;
        setProject(found);
        setSiblings(list);
        setStatus(found ? 'ready' : 'missing');
      })
      .catch(() => {
        if (cancelled) return;
        setProject(null);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [activeSlug, category]);

  useEffect(() => {
    setActiveSlug(slug);
  }, [slug]);

  const switchProject = (item) => {
    window.history.replaceState(window.history.state, '', `/project/${item.slug}${category ? `?category=${category}` : ''}`);
    setActiveSlug(item.slug);
  };

  const buildLink = (item) => `/project/${item.slug}${category ? `?category=${category}` : ''}`;
  const backLink = `${PROJECTS_PATH}${category ? `?category=${category}` : ''}`;

  const detail = project ? project.detail : {};
  const index = project ? siblings.findIndex((item) => item.project_id === project.project_id) : -1;
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;
  const number = index >= 0 ? pad(index + 1) : '';
  const name = project ? stripNumber(project.title) : '';

  const objectives = splitLines(detail.objectives);
  const audience = splitLines(detail.intended_audience);
  const meta = [
    ['Role', detail.student_role],
    ['Duration', detail.duration],
    ['Output', detail.team_type],
  ].filter(([, value]) => value);
  const palette = splitList(detail.color_palette).map(toColor).filter(Boolean);
  const tools = extractTools(detail);
  const links = LINK_FIELDS.map(([field, label]) => ({ label, url: detail[field] })).filter(
    (link) => link.url && /^https?:\/\//i.test(link.url)
  );
  const shots = Array.from({ length: IMAGE_COUNT }, (_, i) => resolveImage(detail[`image_${i + 1}_url`])).filter(
    Boolean
  );
  const shotsKey = shots.join('|');
  const gap = galleryWidth < 700 ? 10 : galleryWidth < 1100 ? 16 : 22;
  const target = Math.max(150, Math.min(440, galleryWidth * 0.3));
  const ready = shots.length > 0 && shots.every((src) => ratios[src]);
  const rows = ready ? buildRows(shots.length, shots.map((src) => ratios[src]), galleryWidth, gap, target) : [];

  const isOpen = lightbox !== null;
  const total = shots.length;

  const openLightbox = (i) => {
    setDirection(0);
    setLightbox({ index: i, closing: false });
  };

  const closeLightbox = () => {
    if (closeTimer.current) return;
    setLightbox((state) => (state ? { ...state, closing: true } : state));
    closeTimer.current = setTimeout(() => {
      setLightbox(null);
      closeTimer.current = null;
    }, CLOSE_DELAY);
  };

  const step = (amount) => {
    if (total < 2) return;
    setDirection(amount);
    setLightbox((state) =>
      state && !state.closing ? { ...state, index: (state.index + amount + total) % total } : state
    );
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') closeLightbox();
      if (event.target && event.target.tagName === 'VIDEO') return;
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, total]);

  useEffect(() => {
    if (!galleryEl) return undefined;
    const update = () => setGalleryWidth(Math.floor(galleryEl.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(galleryEl);
    return () => observer.disconnect();
  }, [galleryEl]);

  useEffect(() => {
    setGalleryVisible(false);
    if (!galleryEl) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setGalleryVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -15% 0px', threshold: 0 }
    );
    observer.observe(galleryEl);
    return () => observer.disconnect();
  }, [galleryEl]);

  useEffect(() => {
    let cancelled = false;
    shotsKey
      .split('|')
      .filter(Boolean)
      .forEach((src) => {
        const video = isVideo(src);
        const probe = video ? document.createElement('video') : new Image();
        const done = (value) => {
          if (cancelled) return;
          setRatios((state) => (state[src] ? state : { ...state, [src]: value }));
        };
        const finish = () => {
          const w = video ? probe.videoWidth : probe.naturalWidth;
          const h = video ? probe.videoHeight : probe.naturalHeight;
          done(w && h ? w / h : 1.5);
        };
        if (video) {
          probe.preload = 'metadata';
          probe.onloadedmetadata = finish;
        } else {
          probe.onload = finish;
        }
        probe.onerror = () => done(1.5);
        probe.src = src;
      });
    return () => {
      cancelled = true;
    };
  }, [shotsKey]);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    []
  );

  const current = lightbox ? shots[lightbox.index] : null;

  return (
    <div className="bkk">
      <Header />

      <main className="details-main">
        {status === 'loading' && <DrawnLoading label="Loading project" />}
        {status === 'error' && <p className="details-message">This project could not be loaded right now</p>}
        {status === 'missing' && <p className="details-message">This project does not exist</p>}

        {project && status === 'ready' && (
          <div className="details-content" key={project.project_id}>
            <section className="details-card">
              <img className="details-clip" src={clipImg} alt="" draggable="false" />

              <div className="details-card-grid">
                <div className="details-text">
                  <h1 className="details-title">{number ? `${number} / ${name}` : name}</h1>

                  {detail.executive_summary && <p className="details-summary">{detail.executive_summary}</p>}

                  {objectives.length > 0 && (
                    <>
                      <h2 className="details-heading">Project Objectives:</h2>
                      <ul className="details-list">
                        {objectives.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </>
                  )}

                  {audience.length > 0 && (
                    <>
                      <h2 className="details-heading">Intended Audience:</h2>
                      <ul className="details-list">
                        {audience.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                <aside className="details-panel">
                  <img className="details-seal" src={sealImg} alt="" draggable="false" />

                  {meta.length > 0 && (
                    <ul className="details-block details-meta">
                      {meta.map(([label, value]) => (
                        <li key={label}>
                          {label}: {value}
                        </li>
                      ))}
                    </ul>
                  )}

                  {palette.length > 0 && (
                    <div className="details-block details-palette">
                      <h3 className="details-panel-title">Color Palette:</h3>
                      <div className="details-swatches">
                        {palette.map((color, i) => (
                          <span
                            key={`${color}-${i}`}
                            className="details-swatch"
                            style={{ backgroundColor: color, '--i': i }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {(tools.length > 0 || links.length > 0) && (
                    <div className="details-block details-extra">
                      {tools.length > 0 && (
                        <div className="details-tools-wrap">
                          <h3 className="details-panel-title">Tools Used:</h3>
                          <div className="details-tools">
                            {tools.map((tool, i) => {
                              const icon = resolveImage(tool.icon_url);
                              return (
                                <span
                                  key={tool.tool_id}
                                  className="details-tool"
                                  title={tool.tool_name}
                                  style={{ '--i': i }}
                                >
                                  {icon && (
                                    <img
                                      src={icon}
                                      alt={tool.tool_name}
                                      draggable="false"
                                      onError={(event) => {
                                        event.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  )}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {links.length > 0 && (
                        <div className="details-links-row">
                          <h3 className="details-panel-title">Links:</h3>
                          {links.map((link) => (
                            <a key={link.label} href={link.url} target="_blank" rel="noreferrer">
                              {link.label}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </aside>
              </div>
            </section>

            {shots.length > 0 && (
              <section className={`details-gallery${galleryVisible ? ' is-visible' : ''}`} ref={setGalleryEl} style={{ gap: `${gap}px` }}>
                {!ready && <DrawnLoading label="Loading images" />}
                {rows.map((row, r) => (
                  <div key={r} className="details-row" style={{ gap: `${gap}px` }}>
                    {row.items.map((i) => (
                      <button
                        key={shots[i]}
                        type="button"
                        className="details-shot"
                        style={{
                          width: `${ratios[shots[i]] * row.height}px`,
                          height: `${row.height}px`,
                          '--i': i,
                        }}
                        onClick={() => openLightbox(i)}
                        aria-label={`Open image ${i + 1} of ${shots.length}`}
                      >
                        {isVideo(shots[i]) ? (
                          <video
                            className="details-shot-img"
                            src={shots[i]}
                            muted
                            loop
                            autoPlay
                            playsInline
                            preload="auto"
                            ref={startMuted}
                          />
                        ) : isPng(shots[i]) ? (
                          <>
                            <img className="details-shot-bg" src={shots[i]} alt="" draggable="false" />
                            <span className="details-shot-shade" />
                            <img
                              className="details-shot-img is-contain"
                              src={shots[i]}
                              alt={`${name} ${i + 1}`}
                              draggable="false"
                            />
                          </>
                        ) : (
                          <img className="details-shot-img" src={shots[i]} alt={`${name} ${i + 1}`} draggable="false" />
                        )}
                      </button>
                    ))}
                  </div>
                ))}
              </section>
            )}

            <nav className="details-nav" aria-label="Project navigation">
              {previous ? (
                <VintageButtonSecondary onClick={() => switchProject(previous)}>Previous Project</VintageButtonSecondary>
              ) : (
                <VintageButtonSecondary onClick={() => navigate(backLink)}>Back</VintageButtonSecondary>
              )}
              {next ? <VintageButton onClick={() => switchProject(next)}>Next Project</VintageButton> : <span />}
            </nav>
          </div>
        )}
      </main>

      <Footer />

      {lightbox &&
        current &&
        createPortal(
          <div
            className={`details-lb${lightbox.closing ? ' is-closing' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label="Image viewer"
            onClick={closeLightbox}
          >
            {isVideo(current) ? (
              <video className="details-lb-bg" src={current} muted loop autoPlay playsInline ref={startMuted} />
            ) : (
              <img className="details-lb-bg" src={current} alt="" draggable="false" />
            )}
            <div className="details-lb-shade" />

            <div className="details-lb-close" onClick={(event) => event.stopPropagation()}>
              <VintageButtonSecondary onClick={closeLightbox}>×</VintageButtonSecondary>
            </div>

            <div className="details-lb-stage" onClick={(event) => event.stopPropagation()}>
              <div className="details-lb-frame">
                <img className="details-lb-seal" src={sealImg} alt="" draggable="false" />
                {isVideo(current) ? (
                  <video
                    key={lightbox.index}
                    className={`details-lb-img${direction > 0 ? ' from-right' : ''}${direction < 0 ? ' from-left' : ''}`}
                    src={current}
                    style={{ '--r': ratios[current] || 1.5 }}
                    controls
                    autoPlay
                    playsInline
                    ref={startWithSound}
                  />
                ) : (
                  <img
                    key={lightbox.index}
                    className={`details-lb-img${isPng(current) ? ' is-png' : ''}${direction > 0 ? ' from-right' : ''}${direction < 0 ? ' from-left' : ''}`}
                    src={current}
                    style={{ '--r': ratios[current] || 1.5 }}
                    alt={`${name} ${lightbox.index + 1}`}
                    draggable="false"
                  />
                )}
              </div>

              <div className="details-lb-bar">
                <div className="details-lb-nav">
                  <VintageButtonSecondary onClick={() => step(-1)}>Back</VintageButtonSecondary>
                </div>
                <span className="details-lb-count">
                  {pad(lightbox.index + 1)} / {pad(total)}
                </span>
                <div className="details-lb-nav">
                  <VintageButton onClick={() => step(1)}>Next</VintageButton>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default Details;