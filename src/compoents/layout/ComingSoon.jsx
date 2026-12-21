import React, { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './ComingSoon.css';

import pocketWatchImg from '../../assets/imgs/pocket-watch.webp';
import VintageButton from '../common/VintageButton';
import { localRect, toLocalPoint } from '../../utils/screen';

const TITLE = 'Coming Soon';

const DEG = Math.PI / 180;
const NATURAL_PERIOD = 4.5;
const DAMPING = 0.5;
const SUSTAIN = 0.12;
const START_AMPLITUDE = 17;
const MIN_AMPLITUDE = 3.5;
const MAX_ANGLE = 70;
const MAX_SPEED = 6;
const START_DELAY_MS = 1000;

const ComingSoon = ({ onBack }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const dropRef = useRef(null);
  const swingRef = useRef(null);
  const physicsRef = useRef({
    angle: 0,
    velocity: 0,
    dragging: false,
    ready: false,
    lastAngle: 0,
    lastTime: 0
  });

  useEffect(() => {
    const swing = swingRef.current;
    const physics = physicsRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const w0 = (2 * Math.PI) / NATURAL_PERIOD;
    const minEnergy = w0 * w0 * (1 - Math.cos(MIN_AMPLITUDE * DEG));

    let frame = 0;
    let last = performance.now();

    const startTimer = setTimeout(() => {
      physics.ready = true;
      if (!reduced) physics.velocity = START_AMPLITUDE * DEG * w0;
    }, START_DELAY_MS);

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (physics.ready && !physics.dragging) {
        const acceleration = -w0 * w0 * Math.sin(physics.angle) - DAMPING * physics.velocity;
        physics.velocity += acceleration * dt;

        if (!reduced) {
          const energy = 0.5 * physics.velocity * physics.velocity + w0 * w0 * (1 - Math.cos(physics.angle));
          if (energy < minEnergy) {
            physics.velocity += (physics.velocity / (Math.abs(physics.velocity) + 0.02)) * SUSTAIN * dt;
          }
        }

        physics.angle += physics.velocity * dt;
      }

      swing.style.rotate = `${physics.angle / DEG}deg`;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => {
      clearTimeout(startTimer);
      cancelAnimationFrame(frame);
    };
  }, []);

  const dragTo = (event) => {
    const physics = physicsRef.current;
    const drop = localRect(dropRef.current);
    const pivotX = drop.left + drop.width / 2;
    const pivotY = drop.top;
    const point = toLocalPoint(event.clientX, event.clientY);
    const dx = point.x - pivotX;
    const dy = Math.max(point.y - pivotY, 20);

    let angle = Math.atan2(-dx, dy);
    angle = Math.max(-MAX_ANGLE * DEG, Math.min(MAX_ANGLE * DEG, angle));

    const now = performance.now();
    const elapsed = (now - physics.lastTime) / 1000;

    if (elapsed > 0) {
      const speed = (angle - physics.lastAngle) / elapsed;
      physics.velocity = physics.velocity * 0.6 + speed * 0.4;
    }

    physics.angle = angle;
    physics.lastAngle = angle;
    physics.lastTime = now;
  };

  const handlePointerDown = (event) => {
    const physics = physicsRef.current;
    if (!physics.ready) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    physics.dragging = true;
    physics.velocity = 0;
    physics.lastAngle = physics.angle;
    physics.lastTime = performance.now();
    swingRef.current.classList.add('is-grabbed');
    dragTo(event);
  };

  const handlePointerMove = (event) => {
    if (!physicsRef.current.dragging) return;
    dragTo(event);
  };

  const handlePointerEnd = (event) => {
    const physics = physicsRef.current;
    if (!physics.dragging) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (performance.now() - physics.lastTime > 80) physics.velocity = 0;
    physics.velocity = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, physics.velocity));
    physics.dragging = false;
    swingRef.current.classList.remove('is-grabbed');
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <section className="cs-root">
      <div className="cs-drop" ref={dropRef}>
        <div
          className="cs-swing"
          ref={swingRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <img className="cs-watch" src={pocketWatchImg} alt="" draggable="false" />
        </div>
      </div>

      <div className="cs-content">
        <h1 className="cs-title">{TITLE}</h1>


        <div className="cs-action">
          <VintageButton onClick={handleBack}>Go Back</VintageButton>
        </div>
      </div>
    </section>
  );
};

export default ComingSoon;