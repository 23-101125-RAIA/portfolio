import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import './Projects.css';
import '../genarel.css';
import { supabase } from '../supabaseClient';
import { sbImg } from '../utils/supabaseImage';

import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';

import paperImg from '../assets/imgs/paper-projects.webp';
import mailboxImg from '../assets/imgs/mailbox.webp';
import pageOneImg from '../assets/imgs/coin-1.webp';
import pageTwoImg from '../assets/imgs/coin-2.webp';

const PAGE_SIZE = 3;
const MAILBOX_WIDTH = 1293;
const PAGE_IMAGES = [pageOneImg, pageTwoImg];
const PROJECT_FIELDS = 'project_id, title, slug, description, image_url';
const IMAGE_BUCKET = 'projects';
const MAX_PROJECTS = PAGE_SIZE * PAGE_IMAGES.length;

const resolveImage = (value) => {
  if (!value) return null;
  if (/^(https?:|data:|blob:|\/)/.test(value)) return value;
  return sbImg(supabase.storage.from(IMAGE_BUCKET).getPublicUrl(value).data.publicUrl, 1000);
};

const fetchProjects = async (slug) => {
  if (!slug) {
    const { data, error } = await supabase.from('projects').select(PROJECT_FIELDS);
    if (error) throw error;
    return data || [];
  }

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('category_id')
    .eq('slug', slug)
    .maybeSingle();
  if (categoryError) throw categoryError;
  if (!category) return [];

  const { data, error } = await supabase
    .from('project_categories')
    .select(`projects (${PROJECT_FIELDS})`)
    .eq('category_id', category.category_id);
  if (error) throw error;

  return (data || [])
    .map((row) => (Array.isArray(row.projects) ? row.projects[0] : row.projects))
    .filter(Boolean);
};

const stripNumber = (title) => (title || '').replace(/^\s*\d+\s*\/\s*/, '');

const prepareProjects = (list) =>
  [...list]
    .sort((a, b) => a.project_id - b.project_id)
    .slice(0, MAX_PROJECTS)
    .map((project, index) => ({
      ...project,
      number: String(index + 1).padStart(2, '0'),
      name: stripNumber(project.title),
      image: resolveImage(project.image_url),
    }));

const useFitScale = (baseWidth) => {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const update = () => setScale(node.clientWidth / baseWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [baseWidth]);

  return [ref, scale];
};

const HIDDEN = -1.04;
const RESTING = -0.10;

const windAt = (t) =>
  Math.sin(t * 1.1) * 0.8 + Math.sin(t * 2.3 + 1.3) * 0.5 + Math.sin(t * 0.53 + 0.4) * 0.7;

const PaperSheet = ({ isOut, children }) => {
  const swingRef = useRef(null);
  const slideRef = useRef(null);
  const sim = useRef({ p: HIDDEN, v: 0, a: 0, w: 0, f: 0, fv: 0, t: Math.random() * 20 });

  useEffect(() => {
    const swing = swingRef.current;
    const slide = slideRef.current;
    if (!swing || !slide) return undefined;

    const s = sim.current;
    const target = isOut ? RESTING : HIDDEN;

    const paint = () => {
      slide.style.transform = `translateY(${s.p * 100}%)`;
      swing.style.transform = `rotate(${s.a}deg) skewX(${-s.w * 0.1}deg) perspective(900px) rotateY(${s.f}deg)`;
      swing.parentElement.style.setProperty(
        '--shade',
        String(Math.min(1, Math.max(0, (s.p - HIDDEN) / 0.1)))
      );
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.p = target;
      s.v = 0;
      s.a = 0;
      s.w = 0;
      s.f = 0;
      s.fv = 0;
      paint();
      return undefined;
    }

    const side = Math.random() < 0.5 ? -1 : 1;
    if (isOut) {
      s.w += side * 16;
      s.fv += -side * 50;
    } else if (s.p > HIDDEN + 0.05) {
      s.w += -side * 10;
      s.fv += side * 34;
    }

    let frame = 0;
    let last = 0;

    const step = (now) => {
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
      last = now;
      s.t += dt;

      s.v += (12 * (target - s.p) - 3.8 * s.v) * dt;
      s.p += s.v * dt;

      const wind = isOut ? windAt(s.t) : 0;
      s.w += (-8.1 * s.a - 1.1 * s.w + 7 * wind) * dt;
      s.a += s.w * dt;
      s.fv += (-16 * s.f - 1.6 * s.fv + 30 * wind) * dt;
      s.f += s.fv * dt;

      const hidden = !isOut && s.p < HIDDEN + 0.01 && Math.abs(s.v) < 0.05;
      if (hidden) {
        s.p = HIDDEN;
        s.v = 0;
        s.a = 0;
        s.w = 0;
        s.f = 0;
        s.fv = 0;
        paint();
        return;
      }

      paint();
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isOut]);

  return (
    <div className="projects-swing" ref={swingRef}>
      <div className="projects-sheet" ref={slideRef} style={{ transform: `translateY(${HIDDEN * 100}%)` }}>
        {children}
      </div>
    </div>
  );
};

const DrawnLoading = () => (
  <div className="projects-loading" role="status" aria-label="Loading">
    <svg className="projects-loading-svg" viewBox="0 0 300 70" aria-hidden="true">
      <text
        className="projects-loading-text"
        x="150"
        y="50"
        textAnchor="middle"
      >
        Loading
      </text>
    </svg>
  </div>
);

const Projects = () => {
  const { slug: routeSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const slug = searchParams.get('category') || routeSlug;
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState('loading');
  const [page, setPage] = useState(0);
  const [activeId, setActiveId] = useState(null);
  const [intro, setIntro] = useState(true);
  const [stageRef, scale] = useFitScale(MAILBOX_WIDTH);

  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 2400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setPage(0);
    setActiveId(null);

    fetchProjects(slug)
      .then((list) => {
        if (cancelled) return;
        setProjects(prepareProjects(list));
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setProjects([]);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const pageCount = Math.ceil(projects.length / PAGE_SIZE);
  const visibleProjects = projects.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const goToPage = (index) => {
    setPage(index);
    setActiveId(null);
  };

  const openProject = (project) => {
    if (!project.slug) return;
    navigate(`/project/${project.slug}${slug ? `?category=${slug}` : ''}`);
  };

  const goBack = () => {
    navigate(-1);
  };

  return (
    <div className="bkk">
      <Header />

      <main className="projects-section">
        <div className="projects-paper">
          <img className="projects-paper-img" src={paperImg} alt="" draggable="false" />

          <div className="projects-paper-content">
            <h1 className="projects-title">Platform Archive</h1>
            <p className="projects-subtitle">
              Selected Works Across Visual Identity, Interactive Systems & Spatial Design.
            </p>

            <ul className="projects-list" onMouseLeave={() => setActiveId(null)}>
              {visibleProjects.map((project, index) => (
                <li
                  key={project.project_id}
                  style={{ '--delay': `${(intro ? 1 : 0) + index * 0.15}s` }}
                >
                  <div
                    className={`projects-box${activeId === project.project_id ? ' is-active' : ''}`}
                    tabIndex={0}
                    role="link"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setActiveId(project.project_id)}
                    onFocus={() => setActiveId(project.project_id)}
                    onBlur={() => setActiveId(null)}
                    onClick={() => openProject(project)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') openProject(project);
                    }}
                  >
                    <h2 className="projects-box-title">
                      {project.number} / {project.name}
                    </h2>
                    <p className="projects-box-text">{project.description}</p>
                  </div>
                </li>
              ))}
            </ul>

            {status === 'loading' && <DrawnLoading />}
            {status === 'error' && (
              <p className="projects-message">Projects could not be loaded right now</p>
            )}
            {status === 'ready' && projects.length === 0 && (
              <p className="projects-message">No projects in this category yet</p>
            )}

            {pageCount > 1 && (
              <nav className="projects-pages" aria-label="Projects pages">
                {Array.from({ length: pageCount }, (_, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`projects-page-btn${page === index ? ' is-current' : ''}`}
                    onClick={() => goToPage(index)}
                    aria-label={`Page ${index + 1}`}
                    aria-current={page === index ? 'page' : undefined}
                  >
                    <img src={PAGE_IMAGES[index]} alt="" draggable="false" />
                  </button>
                ))}
              </nav>
            )}
          </div>
        </div>

        <div className="projects-mailbox">
          <div className="projects-stage" ref={stageRef} aria-hidden="true">
            <div className="projects-stage-inner" style={{ transform: `scale(${scale})` }}>
              <img className="projects-mailbox-img" src={mailboxImg} alt="" draggable="false" />

              <div className="projects-sheets">
                {projects.map((project) => (
                  <div
                    key={project.project_id}
                    className={`projects-face${activeId === project.project_id ? ' is-out' : ''}`}
                  >
                    <PaperSheet isOut={activeId === project.project_id}>
                      {project.image ? (
                        <img src={project.image} alt="" draggable="false" />
                      ) : (
                        <div className="projects-sheet-fallback">
                          <strong>{project.name}</strong>
                        </div>
                      )}
                    </PaperSheet>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="projects-back">
          <VintageButtonSecondary onClick={goBack}>Back</VintageButtonSecondary>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Projects;