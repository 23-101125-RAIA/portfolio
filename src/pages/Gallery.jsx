import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import './Gallery.css';
import '../genarel.css';

import Chandelier from '../assets/imgs/Chandelier.webm';

import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';

import GalleryFrame from '../compoents/layout/GalleryFrame';
import GalleryTunnel from '../compoents/layout/GalleryTunnel';
import useGalleryItems from '../compoents/layout/useGalleryItems';
import {
  FRAME_SLOTS,
  FRAME_RATIO,
  DECOR,
  HERO_ASPECT,
  getFrame,
  toPercent,
} from '../compoents/layout/galleryLayout.js';
import VintageButton from '../compoents/common/VintageButton';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';

const GalleryVR = lazy(() => import('../compoents/layout/GalleryVR'));

const ENTER_DURATION = 850;
const CHANDELIER_SPEED = 0.5;
const HERO_HEIGHT_CQW = 100 / HERO_ASPECT;

const Gallery = () => {
  const { items, loading } = useGalleryItems();
  const [phase, setPhase] = useState('idle');
  const [startIndex, setStartIndex] = useState(0);
  const [vrOpen, setVrOpen] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const enterGallery = (index = 0) => {
    if (phase !== 'idle' || loading || items.length === 0) return;
    setStartIndex(index);
    setPhase('entering');
    timer.current = setTimeout(() => setPhase('tunnel'), ENTER_DURATION);
  };

  const exitGallery = () => setPhase('idle');

  const openVR = () => {
    if (loading || items.length === 0) return;
    setVrOpen(true);
  };

  const slowDownChandelier = (e) => {
    e.currentTarget.playbackRate = CHANDELIER_SPEED;
  };

  return (
    <div className="bkk">
      <Header />

      <main className={`gallery-hero ${phase === 'entering' ? 'is-entering' : ''}`}>
        <div className="gallery-stage" style={{ aspectRatio: HERO_ASPECT }}>
          <video
            className="gallery-chandelier"
            src={Chandelier}
            autoPlay
            loop
            muted
            playsInline
            onLoadedMetadata={slowDownChandelier}
          />

          {DECOR.map((d, i) => {
            const box = toPercent(d);

            return (
              <img
                key={d.id}
                className={`gallery-decor gallery-decor--${d.anim}`}
                src={d.src}
                alt=""
                aria-hidden="true"
                style={{
                  left: `${box.left}%`,
                  top: `${box.top}%`,
                  width: `${box.width}%`,
                  zIndex: d.z,
                  '--rot': `${d.rotate}deg`,
                  '--dur': `${d.dur}s`,
                  '--delay': `${d.delay}s`,
                  '--in': `${0.6 + i * 0.12}s`,
                }}
              />
            );
          })}

          {items.slice(0, FRAME_SLOTS.length).map((item, i) => {
            const slot = FRAME_SLOTS[i];
            const box = toPercent(slot);
            const flyX = (box.left + box.width / 2 - 50) * 1.2;
            const flyY = box.top - 40;
            const drop = (box.top / 100) * HERO_HEIGHT_CQW + box.width * FRAME_RATIO[slot.shape] + 12;

            return (
              <GalleryFrame
                key={item.gallery_id}
                frame={getFrame(i)}
                photo={item.image_url}
                alt={item.title}
                className="gallery-hero__frame"
                onClick={() => enterGallery(i)}
                style={{
                  left: `${box.left}%`,
                  top: `${box.top}%`,
                  width: `${box.width}%`,
                  '--rot': `${slot.rotate}deg`,
                  '--amp': `${slot.amp}deg`,
                  '--idle': `${slot.idle}s`,
                  '--hang': `${slot.hang}s`,
                  '--phase': `${slot.phase}s`,
                  '--drop': `${drop.toFixed(1)}cqw`,
                  '--fly-x': `${flyX}cqw`,
                  '--fly-y': `${flyY}cqw`,
                }}
              />
            );
          })}

          <section className="gallery-intro">
            <h1 className="gallery-intro__heading">
              <span className="gallery-intro__eyebrow">Step Into The</span>
              <span className="gallery-intro__title">Portfolio</span>
            </h1>

            <p className="gallery-intro__text">
              An interactive walkthrough merging experimental mixed-media art with
              functional digital UI architecture.
            </p>

            <div className="gallery-intro__actions">
              <VintageButton onClick={() => enterGallery(0)}>Enter Gallery Space</VintageButton>
              <VintageButtonSecondary onClick={openVR}>VR View</VintageButtonSecondary>
            </div>
          </section>
        </div>
      </main>

      <Footer />

      {phase === 'tunnel' && (
        <GalleryTunnel items={items} startIndex={startIndex} onExit={exitGallery} />
      )}

      {vrOpen && (
        <Suspense fallback={null}>
          <GalleryVR items={items} onExit={() => setVrOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};

export default Gallery;