import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './Categories.css';
import '../genarel.css';
import { supabase } from '../supabaseClient';

import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';

import lanternVideo from '../assets/imgs/lantern.webm';
import dividerImg from '../assets/imgs/divider.webp';
import cabinetImg from '../assets/imgs/cabinet.webp';
import keyImg from '../assets/imgs/key.webp';
import sunImg from '../assets/imgs/hanging-tag.webp';
import scriptImg from '../assets/imgs/writings.webp';
import ComingSoon from '../compoents/layout/ComingSoon';
import VintageButton from '../compoents/common/VintageButton';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';

const INTRO_TEXT =
  'A structured index of work spanning Branding, Coding, UI/UX, Animation, 3D, VR/AR, Games, Research and Graduation. Choose a key to open its archive.';

const LANTERN_SPEED = 0.5;
const KEY_FADE_MS = 450;
const FLY_MS = 1500;

const Catagorys = () => {
  const [categories, setCategories] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterId, setFilterId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [flight, setFlight] = useState(null);
  const [liftedId, setLiftedId] = useState(null);
  const [zoomed, setZoomed] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [docked, setDocked] = useState(false);
  const [closeTick, setCloseTick] = useState(0);
  const [comingSoon, setComingSoon] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const [ratio, setRatio] = useState(1);

  const cabinetRef = useRef(null);
  const keyRefs = useRef({});
  const menuRef = useRef(null);
  const flyRef = useRef(null);
  const timerRef = useRef(null);
  const busyRef = useRef(false);
  const savedScrollRef = useRef(0);
  const pageScrollRef = useRef(0);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('category_id, category_name, slug, description')
        .order('category_id', { ascending: true });

      if (!active) return;
      if (!error && data) setCategories(data);
    };

    load();

    return () => {
      active = false;
      clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!detailOpen || docked) return undefined;

    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    root.style.paddingRight = `${gap}px`;

    return () => {
      root.style.overflow = '';
      root.style.paddingRight = '';
    };
  }, [detailOpen, docked]);

  useLayoutEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }

    window.scrollTo({ top: comingSoon ? 0 : pageScrollRef.current, behavior: 'instant' });
  }, [comingSoon]);

  useLayoutEffect(() => {
    if (docked) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [docked]);

  useLayoutEffect(() => {
    if (!flight) return undefined;

    const fly = flyRef.current;
    const small = keyRefs.current[flight.id];

    if (!fly || !small) {
      setZoomed(true);
      setDetailOpen(true);
      busyRef.current = false;
      return undefined;
    }

    fly.style.transition = 'none';
    fly.style.transform = 'none';

    const to = fly.getBoundingClientRect();
    const from = small.getBoundingClientRect();
    const scale = from.height / to.height;

    fly.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`;
    fly.getBoundingClientRect();

    const frame = requestAnimationFrame(() => {
      fly.style.transition = '';
      fly.style.transform = '';
      setLiftedId(flight.id);
      setDetailOpen(true);
      setZoomed(true);
      timerRef.current = setTimeout(() => {
        savedScrollRef.current = window.scrollY;
        setDocked(true);
        busyRef.current = false;
      }, FLY_MS);
    });

    return () => cancelAnimationFrame(frame);
  }, [flight]);

  const handleLeftLanternReady = (event) => {
    event.currentTarget.playbackRate = LANTERN_SPEED;
  };

  const handleRightLanternReady = (event) => {
    const video = event.currentTarget;
    video.playbackRate = LANTERN_SPEED;
    if (video.duration) video.currentTime = video.duration / 2;
  };

  const computeOrigin = (id) => {
    const cabinet = cabinetRef.current;
    const keyEl = keyRefs.current[id];
    if (!cabinet || !keyEl) return '50% 50%';

    const cabinetRect = cabinet.getBoundingClientRect();
    const keyRect = keyEl.getBoundingClientRect();
    const x = keyRect.left + keyRect.width / 2 - cabinetRect.left;
    const y = keyRect.top + keyRect.height / 2 - cabinetRect.top;

    return `${(x / cabinetRect.width) * 100}% ${(y / cabinetRect.height) * 100}%`;
  };

  const openCategory = (category) => {
    if (category.slug === 'graduation') {
      setMenuOpen(false);
      pageScrollRef.current = window.scrollY;
      setComingSoon(true);
      return;
    }

    if (busyRef.current) return;
    busyRef.current = true;
    clearTimeout(timerRef.current);
    setMenuOpen(false);
    setOrigin(computeOrigin(category.category_id));

    const delay = filterId === category.category_id ? 0 : KEY_FADE_MS;
    setFilterId(category.category_id);

    timerRef.current = setTimeout(() => {
      setSelected(category);
      setFlight({ id: category.category_id, n: Date.now() });
    }, delay);
  };

  const closeCategory = () => {
    if (busyRef.current || !selected) return;
    busyRef.current = true;
    clearTimeout(timerRef.current);
    setDocked(false);
    setCloseTick((tick) => tick + 1);
  };

  useLayoutEffect(() => {
    if (!closeTick || !selected) return;

    window.scrollTo({ top: savedScrollRef.current, behavior: 'instant' });

    const fly = flyRef.current;
    const small = keyRefs.current[selected.category_id];

    setZoomed(false);
    setMenuOpen(false);

    if (fly && small) {
      const to = fly.getBoundingClientRect();
      const from = small.getBoundingClientRect();
      const scale = from.height / to.height;
      fly.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`;
    }

    timerRef.current = setTimeout(() => {
      setDetailOpen(false);
      setLiftedId(null);
      setFilterId(null);
      busyRef.current = false;
    }, FLY_MS);
  }, [closeTick]);

  const handleComingSoonBack = () => {
    setFilterId(null);
    setComingSoon(false);
  };

  const handleMenuPick = (category) => {
    setMenuOpen(false);
    setFilterId(category ? category.category_id : null);
  };

  const filtered = categories.find((category) => category.category_id === filterId);
  const stageClass = `cat-stage${zoomed ? ' is-zoomed' : ''}${detailOpen ? ' is-open' : ''}${docked ? ' is-docked' : ''}`;

  return (
    <div className="bkk">
      <Header />

      {comingSoon && <ComingSoon onBack={handleComingSoonBack} />}

      <main className={stageClass} style={comingSoon ? { display: 'none' } : undefined}>
        <img className="cat-script cat-script-right" src={scriptImg} alt="" />
        <img className="cat-script cat-script-left" src={scriptImg} alt="" />

        <video
          className="cat-lantern cat-lantern-left"
          src={lanternVideo}
          autoPlay
          loop
          muted
          playsInline
          onLoadedMetadata={handleLeftLanternReady}
        />
        <video
          className="cat-lantern cat-lantern-right"
          src={lanternVideo}
          autoPlay
          loop
          muted
          playsInline
          onLoadedMetadata={handleRightLanternReady}
        />

        <section className="cat-view cat-grid-view" aria-hidden={zoomed}>
          <div className="cat-heading">
            <div className="cat-heading-top">
              <span className="cat-title" aria-hidden="true">The</span>

              <div className="cat-menu" ref={menuRef}>
                <img className="cat-sun" src={sunImg} alt="" />

                <button
                  type="button"
                  className="cat-menu-button"
                  aria-haspopup="listbox"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  <span>{filtered ? filtered.category_name : 'All Works'}</span>
                  <svg
                    className={`cat-chevron${menuOpen ? ' is-open' : ''}`}
                    width="14"
                    height="14"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 4l4 4 4-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <ul className={`cat-menu-list${menuOpen ? ' is-open' : ''}`} role="listbox">
                  <li>
                    <button type="button" className="cat-menu-item" onClick={() => handleMenuPick(null)}>
                      All Works
                    </button>
                  </li>
                  {categories.map((category) => (
                    <li key={category.category_id}>
                      <button type="button" className="cat-menu-item" onClick={() => handleMenuPick(category)}>
                        {category.category_name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <h1 className="cat-title" aria-label="The Category Archive">
              <span aria-hidden="true">Category Archive</span>
            </h1>
          </div>

          <p className="cat-desc cat-intro">{INTRO_TEXT}</p>

          <img className="cat-divider" src={dividerImg} alt="" />

          <div className="cat-cabinet-wrap">
            <div
              ref={cabinetRef}
              className="cat-cabinet"
              style={{ transformOrigin: origin, '--cabinet-ratio': ratio }}
            >
              <img
                className="cat-cabinet-img"
                src={cabinetImg}
                alt=""
                draggable="false"
                onLoad={(event) => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
                }}
              />

              <ul className="cat-keys">
                {categories.map((category, index) => {
                  const hidden = filterId !== null && filterId !== category.category_id;
                  const lifted = liftedId === category.category_id;

                  return (
                    <li
                      key={category.category_id}
                      className={`cat-slot${hidden ? ' is-hidden' : ''}${lifted ? ' is-lifted' : ''}`}
                      style={{ '--i': index }}
                    >
                      <button
                        type="button"
                        className="cat-key"
                        style={{ animationDelay: `${(index % 5) * -0.7}s` }}
                        ref={(node) => {
                          keyRefs.current[category.category_id] = node;
                        }}
                        onClick={() => openCategory(category)}
                        aria-label={category.category_name}
                      >
                        <img className="cat-key-img" src={keyImg} alt="" draggable="false" />
                        <span className="cat-key-name">{category.category_name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <section className="cat-view cat-detail-view" aria-hidden={!zoomed}>
          {selected && (
            <>
              <div className="cat-back">
                <VintageButtonSecondary onClick={closeCategory}>Back</VintageButtonSecondary>
              </div>

              <div className="cat-detail">
                <div className="cat-detail-key">
                  <div className="cat-fly" ref={flyRef}>
                    <div className="cat-key cat-key-large">
                      <img className="cat-key-img" src={keyImg} alt="" draggable="false" />
                      <span className="cat-key-name">{selected.category_name}</span>
                    </div>
                  </div>
                </div>

                <div className="cat-detail-text">
                  <h2 className="cat-title">{selected.category_name} Archive</h2>
                  <p className="cat-desc">{selected.description}</p>

                  <div className="cat-actions">
                    <VintageButton to={`/Projects?category=${selected.slug}`}>Explore Projects</VintageButton>
                    <VintageButtonSecondary to="/Timeline">Design Timeline</VintageButtonSecondary>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Catagorys;