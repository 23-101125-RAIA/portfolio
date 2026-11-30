import { BufferGeometry, Float32BufferAttribute } from 'three';

export const HALL_HEIGHT = 4.4;
export const HALF_WIDTH = 2.8;
export const WAINSCOT_HEIGHT = 1.6;

const AMPLITUDE = 4.5;
const WAVELENGTH = 46;
const STEP = 0.5;
const TWO_PI = Math.PI * 2;

export const pathPoint = (t) => ({ x: AMPLITUDE * Math.sin((t / WAVELENGTH) * TWO_PI), z: -t });

export const tangentAt = (t) => {
  const dx = AMPLITUDE * (TWO_PI / WAVELENGTH) * Math.cos((t / WAVELENGTH) * TWO_PI);
  const length = Math.hypot(dx, 1);
  return { x: dx / length, z: -1 / length };
};

export const headingAt = (t) => {
  const tangent = tangentAt(t);
  return Math.atan2(-tangent.x, -tangent.z);
};

export const offsetPoint = (t, side) => {
  const point = pathPoint(t);
  const tangent = tangentAt(t);
  return { x: point.x + tangent.z * side, z: point.z - tangent.x * side };
};

export const lateralOffset = (x, z, t) => {
  const point = pathPoint(t);
  const tangent = tangentAt(t);
  return (x - point.x) * tangent.z - (z - point.z) * tangent.x;
};

const searchParam = (x, z, from, to, step) => {
  let best = from;
  let bestDistance = Infinity;
  for (let t = Math.max(0, from); t <= to; t += step) {
    const point = pathPoint(t);
    const distance = (point.x - x) ** 2 + (point.z - z) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = t;
    }
  }
  return { t: best, distance: bestDistance };
};

export const nearestParam = (x, z, around, maxT) => {
  let best = searchParam(x, z, around - 3, around + 3, 0.05);
  if (best.distance > 16) {
    const coarse = searchParam(x, z, 0, maxT, 0.25);
    best = searchParam(x, z, coarse.t - 0.5, coarse.t + 0.5, 0.05);
  }
  return best.t;
};

const samples = (length) => {
  const list = [];
  let arc = 0;
  let previous = null;
  for (let t = 0; t <= length + 1e-6; t += STEP) {
    const point = pathPoint(t);
    if (previous) arc += Math.hypot(point.x - previous.x, point.z - previous.z);
    list.push({ t, arc });
    previous = point;
  }
  return list;
};

const finish = (positions, uvs, indices) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
};

export const wallGeometry = (length, side, y0, y1, tileWidth, tileHeight) => {
  const positions = [];
  const uvs = [];
  const indices = [];

  samples(length).forEach(({ t, arc }, i) => {
    const point = offsetPoint(t, side);
    positions.push(point.x, y0, point.z, point.x, y1, point.z);
    uvs.push(arc / tileWidth, y0 / tileHeight, arc / tileWidth, y1 / tileHeight);
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });

  return finish(positions, uvs, indices);
};

export const flatGeometry = (length, side0, side1, y) => {
  const positions = [];
  const uvs = [];
  const indices = [];

  samples(length).forEach(({ t, arc }, i) => {
    const a = offsetPoint(t, side0);
    const b = offsetPoint(t, side1);
    positions.push(a.x, y, a.z, b.x, y, b.z);
    uvs.push(0, arc, 1, arc);
    if (i > 0) {
      const k = (i - 1) * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  });

  return finish(positions, uvs, indices);
};