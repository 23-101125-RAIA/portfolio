const ROTATED_QUERY = '(min-width: 320px) and (max-width: 1024px) and (orientation: portrait)';
const SCROLLER_ID = 'page-scroll';
const OVERLAY_ID = 'page-overlay';

export const isRotated = () => window.matchMedia(ROTATED_QUERY).matches;

export const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

const rootEdge = () => {
  const root = document.getElementById('root');
  return root ? root.getBoundingClientRect().right : window.innerWidth;
};

export const toLocalPoint = (clientX, clientY) =>
  isRotated() ? { x: clientY, y: rootEdge() - clientX } : { x: clientX, y: clientY };

export const localRect = (node) => {
  const rect = node.getBoundingClientRect();
  if (!isRotated()) return rect;

  const edge = rootEdge();
  return {
    left: rect.top,
    right: rect.bottom,
    top: edge - rect.right,
    bottom: edge - rect.left,
    width: rect.height,
    height: rect.width,
  };
};

export const swipeForward = (from, to) => {
  const vertical = from.y - to.y;
  if (!isRotated()) return vertical;
  const horizontal = from.x - to.x;
  return Math.abs(horizontal) > Math.abs(vertical) ? horizontal : vertical;
};

const scroller = () => (isRotated() ? document.getElementById(SCROLLER_ID) : null);

export const getScrollTop = () => {
  const node = scroller();
  return node ? node.scrollTop : window.scrollY;
};

export const scrollPageTo = (top) => {
  (scroller() || window).scrollTo({ top, left: 0, behavior: 'instant' });
};

export const lockPageScroll = () => {
  const page = document.getElementById(SCROLLER_ID);
  const { body } = document;
  const previousBody = body.style.overflow;
  const previousPage = page ? page.style.overflow : '';

  body.style.overflow = 'hidden';
  if (page && isRotated()) page.style.overflow = 'hidden';

  return () => {
    body.style.overflow = previousBody;
    if (page) page.style.overflow = previousPage;
  };
};

export const getOverlay = () => document.getElementById(OVERLAY_ID) || document.body;
