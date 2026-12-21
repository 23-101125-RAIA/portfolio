import { isRotated, swipeForward, toLocalPoint } from './screen';

const IGNORE =
  '.peel, .hotel-intro, .gallery-tunnel, .preloader, .lens, .about-locket__swing, .cs-swing, .effect-token, .mirror__glass, textarea';
const SIDE_DRAG = '.tools-stage, .frame-drag';
const SLOP = 8;
const FRICTION = 0.997;
const MIN_SPEED = 0.03;
const MAX_SPEED = 4;
const FRESH_MS = 70;

export const attachTouchScroll = (page) => {
  let touch = null;
  let frame = 0;

  const halt = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const scrollBy = (amount) => {
    const before = page.scrollTop;
    page.scrollTo({ top: before + amount, behavior: 'instant' });
    return page.scrollTop !== before;
  };

  const glide = (initial) => {
    let speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, initial));
    let position = page.scrollTop;
    let last = performance.now();

    const step = (now) => {
      const elapsed = Math.min(now - last, 40);
      last = now;
      position += speed * elapsed;
      speed *= FRICTION ** elapsed;

      const limit = page.scrollHeight - page.clientHeight;
      page.scrollTo({ top: position, behavior: 'instant' });

      if (Math.abs(speed) > MIN_SPEED && position > 0 && position < limit) {
        frame = requestAnimationFrame(step);
      } else {
        frame = 0;
      }
    };

    frame = requestAnimationFrame(step);
  };

  const handleStart = (event) => {
    halt();
    touch = null;

    if (!isRotated() || event.touches.length !== 1) return;
    if (!(event.target instanceof Element) || event.target.closest(IGNORE)) return;
    if (getComputedStyle(page).overflowY === 'hidden') return;

    const point = toLocalPoint(event.touches[0].clientX, event.touches[0].clientY);
    touch = {
      start: point,
      last: point,
      time: performance.now(),
      speed: 0,
      active: false,
      strict: Boolean(event.target.closest(SIDE_DRAG)),
    };
  };

  const handleMove = (event) => {
    if (!touch || event.touches.length !== 1) return;

    const point = toLocalPoint(event.touches[0].clientX, event.touches[0].clientY);

    if (!touch.active) {
      const moveX = Math.abs(point.x - touch.start.x);
      const moveY = Math.abs(point.y - touch.start.y);
      if (Math.max(moveX, moveY) < SLOP) return;
      if (touch.strict && moveX > moveY) {
        touch = null;
        return;
      }
      touch.active = true;
      touch.sideways = moveX > moveY;
      touch.last = point;
    }

    if (event.cancelable) event.preventDefault();

    const from = touch.sideways ? { x: touch.last.x, y: 0 } : { x: 0, y: touch.last.y };
    const to = touch.sideways ? { x: point.x, y: 0 } : { x: 0, y: point.y };
    const amount = swipeForward(from, to);
    const now = performance.now();
    const elapsed = Math.max(1, now - touch.time);

    scrollBy(amount);
    touch.speed = touch.speed * 0.6 + (amount / elapsed) * 0.4;
    touch.last = point;
    touch.time = now;
  };

  const handleEnd = () => {
    if (touch && touch.active && performance.now() - touch.time < FRESH_MS) glide(touch.speed);
    touch = null;
  };

  const handleCancel = () => {
    touch = null;
  };

  page.addEventListener('touchstart', handleStart, { passive: true });
  page.addEventListener('touchmove', handleMove, { passive: false });
  page.addEventListener('touchend', handleEnd);
  page.addEventListener('touchcancel', handleCancel);

  return () => {
    halt();
    page.removeEventListener('touchstart', handleStart);
    page.removeEventListener('touchmove', handleMove);
    page.removeEventListener('touchend', handleEnd);
    page.removeEventListener('touchcancel', handleCancel);
  };
};
