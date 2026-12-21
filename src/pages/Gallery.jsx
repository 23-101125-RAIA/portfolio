import React, { useEffect, useRef, useState } from 'react';
import './Gallery.css';
import '../genarel.css';

import Chandelier from '../assets/imgs/Chandelier.webm';
import chandelierImage from '../assets/imgs/Chandelier-alpha.webp';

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
import AlphaVideo from '../compoents/common/AlphaVideo';
import VintageButton from '../compoents/common/VintageButton';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';

const VR_URL = 'https://hotelvr.raiayakout.com';

const ENTER_DURATION = 850;
const CHANDELIER_SPEED = 0.5;
const HERO_HEIGHT_CQW = 100 / HERO_ASPECT;

const Gallery = () => {
  const { items, loading } = useGalleryItems();
  const [phase, setPhase] = useState('idle');
  const [startIndex, setStartIndex] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const enterGallery = (index = 0) => {
    if (phase !== 'idle' || loading || items.length === 0) return;
    setStartIndex(index);
    setPhase('entering');
    timer.current = setTimeout(() => setPhase('tunnel'), ENTER_DURATION);
  };

  const slots = FRAME_SLOTS.map((slot, index) => ({ ...slot, id: `slot-${index}` })).slice(
    0,
    loading || items.length === 0 ? FRAME_SLOTS.length : items.length
  );

  const exitGallery = () => setPhase('idle');

  const openVR = () => {
    window.open(VR_URL, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="bkk">
      <Header />

      <main className={`gallery-hero ${phase === 'entering' ? 'is-entering' : ''}`}>
        <div className="gallery-stage" style={{ aspectRatio: HERO_ASPECT }}>
          <AlphaVideo
            className="gallery-chandelier"
            src={Chandelier}
            image={chandelierImage}
            rate={CHANDELIER_SPEED}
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

          {slots.map((slot, i) => {
            const item = items[i];
            const box = toPercent(slot);
            const flyX = (box.left + box.width / 2 - 50) * 1.2;
            const flyY = box.top - 40;
            const drop = (box.top / 100) * HERO_HEIGHT_CQW + box.width * FRAME_RATIO[slot.shape] + 12;

            return (
              <GalleryFrame
                key={slot.id}
                frame={getFrame(i)}
                photo={item ? item.image_url : null}
                alt={item ? item.title : ''}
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
    </div>
  );
};

export default Gallery;
