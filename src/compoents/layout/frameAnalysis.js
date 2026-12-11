const ANALYSIS_SIZE = 480;
const ALPHA_LIMIT = 40;
const WHITE_LIMIT = 244;
const MAX_AREA = 0.8;
const MIN_AREA = 0.01;

const FALLBACK = {
  square: { box: { left: 12, top: 12, width: 76, height: 76 }, radius: '2%' },
  oval: { box: { left: 14, top: 12, width: 72, height: 76 }, radius: '50%' },
  circle: { box: { left: 12, top: 12, width: 76, height: 76 }, radius: '50%' },
};

const cache = new Map();

const loadElement = (src, cors) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    if (cors) image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

const isLocal = (src) => {
  if (/^(data|blob):/.test(src)) return true;
  try {
    return new URL(src, window.location.href).origin === window.location.origin;
  } catch (error) {
    return true;
  }
};

const withBust = (src) => `${src}${src.includes('?') ? '&' : '?'}vr=${Date.now()}`;

const fetchBlob = async (src, cache) => {
  const response = await fetch(src, { mode: 'cors', cache });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
};

const fromBlob = async (blob) => {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await loadElement(objectUrl, false);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export const loadImage = async (src) => {
  if (isLocal(src)) return loadElement(src, true);

  try {
    return await fromBlob(await fetchBlob(src, 'default'));
  } catch (error) {
    try {
      return await fromBlob(await fetchBlob(src, 'reload'));
    } catch (retryError) {
      return loadElement(withBust(src), true);
    }
  }
};

const isHoleAt = (data, pixel) => {
  const i = pixel * 4;
  return (
    data[i + 3] < ALPHA_LIMIT ||
    (data[i] > WHITE_LIMIT && data[i + 1] > WHITE_LIMIT && data[i + 2] > WHITE_LIMIT)
  );
};

export const findHole = (data, width, height) => {
  const total = width * height;
  const centerX = width >> 1;
  const centerY = height >> 1;
  const limit = Math.floor(Math.min(width, height) * 0.3);
  let start = -1;

  for (let r = 0; r <= limit && start < 0; r += 3) {
    for (let dy = -r; dy <= r && start < 0; dy += 3) {
      for (let dx = -r; dx <= r; dx += 3) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const pixel = (centerY + dy) * width + (centerX + dx);
        if (isHoleAt(data, pixel)) {
          start = pixel;
          break;
        }
      }
    }
  }

  if (start < 0) return null;

  const mask = new Uint8Array(total);
  const stack = new Int32Array(total);
  let top = 0;
  stack[top++] = start;
  mask[start] = 1;

  let count = 0;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let leaks = false;

  const visit = (next) => {
    if (!mask[next] && isHoleAt(data, next)) {
      mask[next] = 1;
      stack[top++] = next;
    }
  };

  while (top > 0) {
    const pixel = stack[--top];
    const x = pixel % width;
    const y = (pixel / width) | 0;

    count += 1;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) leaks = true;

    if (x > 0) visit(pixel - 1);
    if (x < width - 1) visit(pixel + 1);
    if (y > 0) visit(pixel - width);
    if (y < height - 1) visit(pixel + width);
  }

  const area = count / total;
  if (leaks || area > MAX_AREA || area < MIN_AREA) return null;

  return { mask, minX, minY, maxX, maxY };
};

const build = async (src, shape) => {
  const image = await loadImage(src);
  const aspect = image.naturalWidth / image.naturalHeight;
  const scale = Math.min(1, ANALYSIS_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);

  const hole = findHole(ctx.getImageData(0, 0, width, height).data, width, height);

  if (!hole) {
    const fallback = FALLBACK[shape] || FALLBACK.square;
    return { image, aspect, bbox: fallback.box, mask: null, maskUrl: null, radius: fallback.radius };
  }

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskCtx = maskCanvas.getContext('2d');
  const output = maskCtx.createImageData(width, height);

  for (let p = 0; p < hole.mask.length; p += 1) {
    if (hole.mask[p]) {
      const i = p * 4;
      output.data[i] = 255;
      output.data[i + 1] = 255;
      output.data[i + 2] = 255;
      output.data[i + 3] = 255;
    }
  }
  maskCtx.putImageData(output, 0, 0);

  return {
    image,
    aspect,
    bbox: {
      left: (hole.minX / width) * 100,
      top: (hole.minY / height) * 100,
      width: ((hole.maxX - hole.minX + 1) / width) * 100,
      height: ((hole.maxY - hole.minY + 1) / height) * 100,
    },
    mask: maskCanvas,
    maskUrl: maskCanvas.toDataURL('image/png'),
    radius: '0',
  };
};

export const analyzeFrame = (src, shape = 'square') => {
  if (!cache.has(src)) cache.set(src, build(src, shape));
  return cache.get(src);
};