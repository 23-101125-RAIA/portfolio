import React, { useEffect, useRef, useState } from 'react';
import './About.css';
import '../genarel.css';
import { supabase } from '../supabaseClient';
import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';
import locketImage from '../assets/imgs/locket.webp';
import flowerLeftImage from '../assets/imgs/flower-right1.webp';
import flowerRightImage from '../assets/imgs/flower-left1.webp';
import ribbonLeftImage from '../assets/imgs/ribbon-left.webp';
import ribbonRightImage from '../assets/imgs/ribbon-right.webp';
import frameImage from '../assets/imgs/frame.webp';
import starImage from '../assets/imgs/star.webp';
import cardBackTexture from '../assets/imgs/paper-texture.webp';
import cardFrontOne from '../assets/imgs/card-front-1.webp';
import cardFrontTwo from '../assets/imgs/card-front-2.webp';
import cardFrontThree from '../assets/imgs/card-front-3.webp';
import fleurImage from '../assets/imgs/fleur.webp';
import VintageButtonSecondary from '../compoents/common/VintageButtonSecondary';
import VintageButton from '../compoents/common/VintageButton';
import { localRect, toLocalPoint } from '../utils/screen';

const CV_LINK = '';

const cardFronts = [cardFrontOne, cardFrontTwo, cardFrontThree];

const DEG = Math.PI / 180;
const LOCKET_PERIOD = 4.5;
const LOCKET_DAMPING = 0.5;
const LOCKET_MAX_ANGLE = 70;
const LOCKET_MAX_SPEED = 6;
const LOCKET_READY_MS = 2500;

const useInView = (threshold = 0.2) => {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, visible];
};

const readCssAngle = (node) => {
  const style = getComputedStyle(node);
  let angle = 0;

  if (style.transform && style.transform !== 'none') {
    const matrix = new DOMMatrix(style.transform);
    angle += Math.atan2(matrix.b, matrix.a);
  }

  if (style.rotate && style.rotate !== 'none') {
    const value = parseFloat(style.rotate);
    if (!Number.isNaN(value)) angle += value * DEG;
  }

  return angle;
};

const useLocketDrag = (wrapRef) => {
  useEffect(() => {
    const wrap = wrapRef.current;
    const swing = wrap ? wrap.querySelector('.about-locket__swing') : null;
    if (!wrap || !swing) return undefined;

    const w0 = (2 * Math.PI) / LOCKET_PERIOD;
    const physics = {
      angle: 0,
      velocity: 0,
      dragging: false,
      ready: false,
      lastAngle: 0,
      lastTime: 0,
      offset: 0,
      pivotX: 0,
      pivotY: 0,
      origin: null
    };

    let frame = 0;
    let last = 0;

    const apply = () => {
      wrap.style.rotate = `${physics.angle / DEG}deg`;
    };

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      physics.velocity += (-w0 * w0 * Math.sin(physics.angle) - LOCKET_DAMPING * physics.velocity) * dt;
      physics.angle += physics.velocity * dt;

      if (Math.abs(physics.angle) < 0.0003 && Math.abs(physics.velocity) < 0.003) {
        physics.angle = 0;
        physics.velocity = 0;
        wrap.style.rotate = '';
        frame = 0;
        return;
      }

      apply();
      frame = requestAnimationFrame(tick);
    };

    const run = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const measure = () => {
      const previous = wrap.style.rotate;
      wrap.style.rotate = 'none';
      const wrapRect = localRect(wrap);

      if (!physics.origin || (physics.angle === 0 && physics.velocity === 0)) {
        const swingRect = localRect(swing);
        const [originX, originY] = getComputedStyle(swing).transformOrigin.split(' ').map(parseFloat);
        const cssAngle = readCssAngle(swing);
        const dx = swing.offsetWidth / 2 - originX;
        const dy = swing.offsetHeight / 2 - originY;
        const pivotX = swingRect.left + swingRect.width / 2 - (dx * Math.cos(cssAngle) - dy * Math.sin(cssAngle));
        const pivotY = swingRect.top + swingRect.height / 2 - (dx * Math.sin(cssAngle) + dy * Math.cos(cssAngle));

        physics.origin = { x: pivotX - wrapRect.left, y: pivotY - wrapRect.top };
        wrap.style.transformOrigin = `${physics.origin.x}px ${physics.origin.y}px`;
      }

      wrap.style.rotate = previous;
      physics.pivotX = wrapRect.left + physics.origin.x;
      physics.pivotY = wrapRect.top + physics.origin.y;
    };

    const dragTo = (event) => {
      const point = toLocalPoint(event.clientX, event.clientY);
      const dx = point.x - physics.pivotX;
      const dy = Math.max(point.y - physics.pivotY, 20);

      let angle = Math.atan2(-dx, dy) - physics.offset;
      angle = Math.max(-LOCKET_MAX_ANGLE * DEG, Math.min(LOCKET_MAX_ANGLE * DEG, angle));

      const now = performance.now();
      const elapsed = (now - physics.lastTime) / 1000;

      if (elapsed > 0) {
        const speed = (angle - physics.lastAngle) / elapsed;
        physics.velocity = physics.velocity * 0.6 + speed * 0.4;
      }

      physics.angle = angle;
      physics.lastAngle = angle;
      physics.lastTime = now;
      apply();
    };

    const handleDown = (event) => {
      if (!physics.ready) return;

      cancelAnimationFrame(frame);
      frame = 0;

      measure();
      physics.offset = readCssAngle(swing);
      swing.style.animationPlayState = 'paused';
      swing.style.cursor = 'grabbing';
      swing.setPointerCapture(event.pointerId);

      physics.dragging = true;
      physics.velocity = 0;
      physics.lastAngle = physics.angle;
      physics.lastTime = performance.now();
      dragTo(event);
    };

    const handleMove = (event) => {
      if (!physics.dragging) return;
      dragTo(event);
    };

    const handleEnd = (event) => {
      if (!physics.dragging) return;

      if (swing.hasPointerCapture(event.pointerId)) {
        swing.releasePointerCapture(event.pointerId);
      }

      if (performance.now() - physics.lastTime > 80) physics.velocity = 0;
      physics.velocity = Math.max(-LOCKET_MAX_SPEED, Math.min(LOCKET_MAX_SPEED, physics.velocity));
      physics.dragging = false;
      swing.style.cursor = 'grab';
      swing.style.animationPlayState = '';
      run();
    };

    const markReady = () => {
      if (physics.ready) return;
      physics.ready = true;
      swing.style.pointerEvents = 'auto';
      swing.style.cursor = 'grab';
      swing.style.touchAction = 'none';
      swing.style.userSelect = 'none';
    };

    const readyTimer = setTimeout(markReady, LOCKET_READY_MS);

    wrap.addEventListener('animationend', markReady);
    swing.addEventListener('pointerdown', handleDown);
    swing.addEventListener('pointermove', handleMove);
    swing.addEventListener('pointerup', handleEnd);
    swing.addEventListener('pointercancel', handleEnd);

    return () => {
      clearTimeout(readyTimer);
      cancelAnimationFrame(frame);
      wrap.removeEventListener('animationend', markReady);
      swing.removeEventListener('pointerdown', handleDown);
      swing.removeEventListener('pointermove', handleMove);
      swing.removeEventListener('pointerup', handleEnd);
      swing.removeEventListener('pointercancel', handleEnd);
      wrap.style.rotate = '';
      wrap.style.transformOrigin = '';
      swing.style.pointerEvents = '';
      swing.style.cursor = '';
      swing.style.touchAction = '';
      swing.style.userSelect = '';
      swing.style.animationPlayState = '';
    };
  }, [wrapRef]);
};

const renderHeading = (text) =>
  text.split(' ').map((word, index) => (
    <React.Fragment key={`${word}-${index}`}>
      {index > 0 && ' '}
      <span className={/^(designer|art)\W*$/i.test(word) ? 'about-title__accent' : undefined}>{word}</span>
    </React.Fragment>
  ));

const AboutLocket = () => {
  const wrapRef = useRef(null);
  useLocketDrag(wrapRef);

  return (
    <div className="about-locket" ref={wrapRef}>
      <img className="about-locket__swing" src={locketImage} alt="Portrait locket" draggable="false" />
    </div>
  );
};

const AboutHero = ({ about }) => (
  <section className="about-hero">
    <div className="about-flower about-flower--left">
      <img src={flowerLeftImage} alt="" />
    </div>
    <div className="about-flower about-flower--right">
      <img src={flowerRightImage} alt="" />
    </div>

    <div className="about-ribbon about-ribbon--left">
      <img src={ribbonLeftImage} alt="" />
    </div>
    <div className="about-ribbon about-ribbon--right">
      <img src={ribbonRightImage} alt="" />
    </div>

    <AboutLocket />

    <div className="about-title-wrap">
      <img className="about-star about-star--left" src={starImage} alt="" />
      <h1 className="about-title">{renderHeading(about.heading || '')}</h1>
      <img className="about-star about-star--right" src={starImage} alt="" />
    </div>

    <div className="about-frame">
      <div className="about-frame__paper" />
      <img className="about-frame__image" src={frameImage} alt="" />
      <div className="about-frame__content">
        <p className="about-frame__text">{about.bio_text}</p>
        <div className="about-frame__actions">
          <VintageButton to="/exhibition">{about.exhibitions_button_label}</VintageButton>
          <VintageButtonSecondary href={CV_LINK || about.cv_url} download>
            {about.cv_button_label}
          </VintageButtonSecondary>
        </div>
      </div>
    </div>
  </section>
);

const CoreValues = ({ title, subtitle, cards }) => {
  const [ref, visible] = useInView(0.15);

  return (
    <section ref={ref} className={`about-values${visible ? ' is-visible' : ''}`}>
      <h2 className="about-values__title">{title}</h2>
      {subtitle && <p className="about-values__subtitle">{subtitle}</p>}

      <div className="about-cards">
        {cards.map((card, index) => (
          <article key={card.card_id} className={`about-card about-card--${(index % 3) + 1}`} tabIndex={0}>
            <div className="about-card__tilt">
              <div className="about-card__inner">
                <div className="about-card__face about-card__front">
                  <img src={cardFronts[index % cardFronts.length]} alt={card.title} />
                </div>
                <div className="about-card__face about-card__back">
                  <img className="about-card__texture" src={cardBackTexture} alt="" />
                  <img className="about-card__icon" src={card.icon_image_url || fleurImage} alt="" />
                  <h3 className="about-card__title">
                    {card.card_number} / {card.title}
                  </h3>
                  <p className="about-card__text">{card.description}</p>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

const About = () => {
  const [about, setAbout] = useState(null);
  const [cards, setCards] = useState([]);
  const [sectionTitle, setSectionTitle] = useState('');
  const [sectionSubtitle, setSectionSubtitle] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const [aboutResult, cardsResult, pageResult] = await Promise.all([
        supabase.from('about_page').select('*').order('about_id', { ascending: true }).limit(1).maybeSingle(),
        supabase
          .from('about_cards')
          .select('*')
          .order('display_order', { ascending: true })
          .order('card_id', { ascending: true }),
        supabase.from('site_pages').select('section_title, section_subtitle').eq('page_id', 8).maybeSingle()
      ]);

      if (!active) return;

      setAbout(aboutResult.data);
      setCards(cardsResult.data || []);
      setSectionTitle(pageResult.data?.section_title || '');
      setSectionSubtitle(pageResult.data?.section_subtitle || '');
      setLoaded(true);
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bkk">
      <Header />

      <main className="about">
        {loaded && about && <AboutHero about={about} />}
        {loaded && cards.length > 0 && (
          <CoreValues title={sectionTitle} subtitle={sectionSubtitle} cards={cards} />
        )}
      </main>

      <Footer />
    </div>
  );
};

export default About;