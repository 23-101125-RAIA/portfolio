import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import './Details.css';
import '../genarel.css';
import { supabase } from '../supabaseClient';

import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';

import clipImg from '../assets/imgs/clip.png';
import sealImg from '../assets/imgs/wax-seal.png';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';
import VintageButton from '../compoents/common/VintageButton';

const PROJECTS_PATH = '/projects';
const IMAGE_BUCKET = 'projects';
const IMAGE_COUNT = 8;
const PROJECT_FIELDS = 'project_id, title, slug, description, image_url';

const TOOL_ICONS = {
  figma: null,
  'adobe illustrator': null,
  'adobe photoshop': null,
  'gemini ai': null,
  'react native': null,
  html: null,
  css: null,
  javascript: null,
  supabase: null,
  'after effects': null,
  'premiere pro': null,
  blender: null,
  'cycles render': null,
  '<model-viewer>': null,
};

const LINK_FIELDS = [
  ['live_url', 'Website'],
  ['behance_url', 'Behance'],
  ['github_url', 'Github'],
  ['figma_url', 'Figma'],
  ['youtube_url', 'YouTube'],
];

const resolveImage = (value) => {
  if (!value) return null;
  if (/^(https?:|data:|blob:|\/)/.test(value)) return value;
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(value).data.publicUrl;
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

const fetchProject = async (slug) => {
  const { data, error } = await supabase
    .from('projects')
    .select(`${PROJECT_FIELDS}, project_details (*)`)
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

const Details = () => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const category = searchParams.get('category');
  const [project, setProject] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    window.scrollTo(0, 0);

    Promise.all([fetchProject(slug), fetchSiblings(category)])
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
  }, [slug, category]);

  const buildLink = (item) => `/project/${item.slug}${category ? `?category=${category}` : ''}`;
  const backLink = `${PROJECTS_PATH}${category ? `?category=${category}` : ''}`;

  const detail = project ? project.detail : {};
  const index = project ? siblings.findIndex((item) => item.project_id === project.project_id) : -1;
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;
  const number = index >= 0 ? String(index + 1).padStart(2, '0') : '';
  const name = project ? stripNumber(project.title) : '';

  const objectives = splitLines(detail.objectives);
  const audience = splitLines(detail.intended_audience);
  const meta = [
    ['Role', detail.student_role],
    ['Duration', detail.duration],
    ['Team', detail.team_type],
  ].filter(([, value]) => value);
  const palette = splitList(detail.color_palette).map(toColor).filter(Boolean);
  const tools = splitList(detail.tools_used);
  const links = LINK_FIELDS.map(([field, label]) => ({ label, url: detail[field] })).filter(
    (link) => link.url && /^https?:\/\//i.test(link.url)
  );
  const shots = Array.from({ length: IMAGE_COUNT }, (_, i) => resolveImage(detail[`image_${i + 1}_url`])).filter(
    Boolean
  );

  return (
    <div className="bkk">
      <Header />

      <main className="details-main">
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
                              const icon = TOOL_ICONS[tool.toLowerCase()];
                              return (
                                <span key={`${tool}-${i}`} className="details-tool" title={tool} style={{ '--i': i }}>
                                  {icon && <img src={icon} alt={tool} draggable="false" />}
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
              <section className={`details-gallery count-${shots.length}`}>
                {shots.map((src, i) => (
                  <figure key={src} className="details-shot" style={{ '--i': i }}>
                    <img src={src} alt={`${name} ${i + 1}`} draggable="false" />
                  </figure>
                ))}
              </section>
            )}

            <nav className="details-nav" aria-label="Project navigation">
              {previous ? (
                <VintageButtonSecondary to={buildLink(previous)}>Previous Project</VintageButtonSecondary>
              ) : (
                <VintageButtonSecondary to={backLink}>Back</VintageButtonSecondary>
              )}
              {next ? <VintageButton to={buildLink(next)}>Next Project</VintageButton> : <span />}
            </nav>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Details;