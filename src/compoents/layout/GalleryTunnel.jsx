import React, { useEffect, useRef, useState } from 'react';
import GalleryFrame from './GalleryFrame';
import { getFrame } from './galleryLayout';
import { isTouch, lockPageScroll, swipeForward, toLocalPoint } from '../../utils/screen';
import VintageButton from '../common/VintageButton';

const DEPTH_GAP = 650;
const SCROLL_SPEED = 1.5;
const SMOOTHING = 0.08;
const DRIFT_VW = 24;
const FOCUS_NEAR = 150;
const FOCUS_RANGE = 500;
const MAX_BLUR = 9;
const DIM_OPACITY = 0.35;
const TOUCH_DIM_OPACITY = 0.08;
const VISIBLE_DISTANCE = 1900;
const REST_OFFSET = 40;
const SNAP_DELAY = 140;

const clamp01 = (value) => Math.min(1, Math.max(0, value));

const lookAt = (relativeZ, maxBlur) => {
  const focus =
    relativeZ >= -FOCUS_NEAR ? 1 : 1 - clamp01((-relativeZ - FOCUS_NEAR) / FOCUS_RANGE);
  const arriving = clamp01((relativeZ + VISIBLE_DISTANCE) / 500);
  const leaving = clamp01((350 - relativeZ) / 250);
  const blur = (1 - focus) * maxBlur;
  const dim = maxBlur > 0 ? DIM_OPACITY : TOUCH_DIM_OPACITY;

  return {
    focus,
    style: {
      opacity: arriving * leaving * (dim + (1 - dim) * focus),
      visibility: arriving * leaving > 0.001 ? 'visible' : 'hidden',
      filter: blur > 0.1 ? `blur(${blur.toFixed(1)}px)` : 'none',
    },
  };
};

const splitTitle = (title = '') => {
  const [no, ...rest] = title.split(' / ');
  return rest.length ? { no, name: rest.join(' / ') } : { no: '', name: title };
};

const restPoint = (index) => (index <= 0 ? 0 : index * DEPTH_GAP - REST_OFFSET);

const GalleryTunnel = ({ items, startIndex = 0, onExit }) => {
  const [maxBlur] = useState(() => (isTouch() ? 0 : MAX_BLUR));
  const lastIndex = items.length + 1;
  const maxDepth = restPoint(lastIndex);
  const startDepth = restPoint(startIndex + 1);

  const [depth, setDepth] = useState(Math.max(0, startDepth - DEPTH_GAP));
  const target = useRef(startDepth);
  const current = useRef(Math.max(0, startDepth - DEPTH_GAP));

  useEffect(() => {
    return lockPageScroll();
  }, []);

  useEffect(() => {
    let frame;
    let lastTouch = null;
    let snapTimer = null;

    const nearestIndex = () =>
      Math.min(lastIndex, Math.max(0, Math.round((target.current + REST_OFFSET) / DEPTH_GAP)));

    const snap = () => {
      target.current = restPoint(nearestIndex());
    };

    const queueSnap = () => {
      clearTimeout(snapTimer);
      snapTimer = setTimeout(snap, SNAP_DELAY);
    };

    const move = (delta) => {
      target.current = Math.min(maxDepth, Math.max(0, target.current + delta));
      queueSnap();
    };

    const step = (direction) => {
      clearTimeout(snapTimer);
      const index = Math.min(lastIndex, Math.max(0, nearestIndex() + direction));
      target.current = restPoint(index);
    };

    const onWheel = (e) => {
      e.preventDefault();
      move(e.deltaY * SCROLL_SPEED);
    };

    const onKey = (e) => {
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault();
        step(1);
      }
      if (['ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        step(-1);
      }
      if (e.key === 'Escape') onExit();
    };

    const onTouchStart = (e) => {
      lastTouch = toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
    };

    const onTouchMove = (e) => {
      const point = toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
      if (lastTouch) move(swipeForward(lastTouch, point) * 3);
      lastTouch = point;
    };

    const tick = () => {
      current.current += (target.current - current.current) * SMOOTHING;
      if (Math.abs(target.current - current.current) < 0.05) current.current = target.current;
      setDepth(current.current);
      frame = requestAnimationFrame(tick);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('touchstart', onTouchStart);
    window.addEventListener('touchmove', onTouchMove);
    frame = requestAnimationFrame(tick);

    return () => {
      clearTimeout(snapTimer);
      cancelAnimationFrame(frame);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [maxDepth, lastIndex, onExit]);

  const endZ = -(items.length + 1) * DEPTH_GAP;
  const endLook = lookAt(depth + endZ, maxBlur);

  return (
    <div className="gallery-tunnel" role="dialog" aria-label="Gallery walkthrough">
      <div className="gallery-tunnel__scene" style={{ transform: `translate3d(0, 0, ${depth}px)` }}>
        {items.map((item, i) => {
          const z = -(i + 1) * DEPTH_GAP;
          const isRight = i % 2 === 1;
          const { no, name } = splitTitle(item.title);
          const look = lookAt(depth + z, maxBlur);
          const drift = (isRight ? 1 : -1) * (1 - look.focus) * DRIFT_VW;
          const x = `calc(-50% + ${(drift / 100).toFixed(4)} * var(--rw))`;

          return (
            <article
              key={item.gallery_id}
              className={`gallery-tunnel__item ${isRight ? 'is-right' : ''}`}
              style={{ transform: `translate3d(${x}, -50%, ${z}px)`, ...look.style }}
            >
              <GalleryFrame frame={getFrame(i)} photo={item.image_url} alt={item.title} />
              <div className="gallery-tunnel__caption">
                {no && <p className="gallery-tunnel__no">{no}</p>}
                <h2 className="gallery-tunnel__title1">{name}</h2>
                {item.subtitle && <p className="gallery-tunnel__subtitle">{item.subtitle}</p>}
                {item.description && <p className="gallery-tunnel__desc">{item.description}</p>}
              </div>
            </article>
          );
        })}

        <div
          className="gallery-tunnel__end"
          style={{
            transform: `translate3d(-50%, -50%, ${endZ}px)`,
            ...endLook.style,
            pointerEvents: endLook.focus > 0.6 ? 'auto' : 'none',
          }}
        >
          <h2 className="gallery-tunnel__title">That&rsquo;s the whole gallery</h2>
          <VintageButton onClick={onExit}>Return to Gallery</VintageButton>
        </div>
      </div>

      <p className="gallery-tunnel__hint">
        {depth < DEPTH_GAP * 1.5 ? 'Scroll, swipe or press ↓ to walk deeper' : ''}
      </p>
      <div className="gallery-tunnel__progress">
        <i style={{ width: `${(depth / maxDepth) * 100}%` }} />
      </div>
    </div>
  );
};

export default GalleryTunnel;