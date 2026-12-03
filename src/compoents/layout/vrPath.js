import { BufferGeometry, Float32BufferAttribute } from 'three';

export const HALL_HEIGHT = 4.4;
export const HALF_WIDTH = 2.8;
export const WAINSCOT_HEIGHT = 1.05;

const AMPLITUDE = 3.6;
const WAVELENGTH = 50;
const STEP = 0.4;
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
  let best = searchParam(x, z, around - 3, Math.min(maxT, around + 3), 0.05);
  if (best.distance > 16) {
    const coarse = searchParam(x, z, 0, maxT, 0.25);
    best = searchParam(x, z, coarse.t - 0.5, Math.min(maxT, coarse.t + 0.5), 0.05);
  }
  return best.t;
};

export const paramAtArc = (t, side, distance) => {
  const direction = distance < 0 ? -1 : 1;
  const goal = Math.abs(distance);
  let current = t;
  let travelled = 0;
  let previous = offsetPoint(t, side);

  while (travelled < goal && Math.abs(current - t) < 100) {
    current += direction * 0.05;
    const point = offsetPoint(current, side);
    travelled += Math.hypot(point.x - previous.x, point.z - previous.z);
    previous = point;
  }
  return current;
};

const samples = (length, side) => {
  const list = [];
  const count = Math.max(1, Math.ceil(length / STEP));
  let arc = 0;
  let previous = null;

  for (let i = 0; i <= count; i += 1) {
    const t = Math.min(length, i * STEP);
    const point = offsetPoint(t, side);
    if (previous) arc += Math.hypot(point.x - previous.x, point.z - previous.z);
    list.push({ t, arc, point });
    previous = point;
  }
  return list;
};

const finish = (positions, uvs, indices) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
};

export const wallGeometry = (length, side, y0, y1, tileWidth, tileHeight) => {
  const positions = [];
  const uvs = [];
  const indices = [];
  const direction = side < 0 ? -1 : 1;

  samples(length, side).forEach(({ arc, point }, i) => {
    const u = (direction * arc) / tileWidth;
    positions.push(point.x, y0, point.z, point.x, y1, point.z);
    uvs.push(u, y0 / tileHeight, u, y1 / tileHeight);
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

  samples(length, 0).forEach(({ t, arc }, i) => {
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