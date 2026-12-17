import React, { useMemo } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  LatheGeometry,
  Matrix4,
  SRGBColorSpace,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const CHANDELIER_SIZE = 1.15;

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const L1 = norm([0.35, 0.8, 0.5]);
const L2 = norm([-0.6, 0.35, 0.7]);

export const matcapPixels = (size, dark, base, light, options = {}) => {
  const { gloss = 1, flat = 0, rim = 0 } = options;
  const data = new Uint8ClampedArray(size * size * 4);

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let x = (px / (size - 1)) * 2 - 1;
      let y = 1 - (py / (size - 1)) * 2;
      let r2 = x * x + y * y;
      if (r2 > 1) {
        const l = Math.sqrt(r2);
        x /= l;
        y /= l;
        r2 = 1;
      }
      const z = Math.sqrt(Math.max(0, 1 - r2));
      const rx = 2 * z * x;
      const ry = 2 * z * y;
      const rz = 2 * z * z - 1;

      const sky = smooth(-0.35, 0.85, ry);
      let env = 0.16 + 0.84 * sky;
      env *= 1 - 0.6 * Math.exp(-(ry * ry) / 0.01);
      env *= 1 - 0.28 * smooth(0.5, 1, Math.abs(rx));
      env = flat + (1 - flat) * env;

      const spec =
        Math.pow(Math.max(0, rx * L1[0] + ry * L1[1] + rz * L1[2]), 70) * 1.1 +
        Math.pow(Math.max(0, rx * L2[0] + ry * L2[1] + rz * L2[2]), 36) * 0.5;

      let c = mix(dark, base, Math.min(1, env * 1.25));
      c = mix(c, light, Math.max(0, env - 0.65) * 1.4 * gloss);
      const edge = Math.pow(1 - z, 3) * rim;
      const lift = Math.min(1, spec * gloss + edge);
      c = mix(c, light, lift);

      const i = (py * size + px) * 4;
      data[i] = c[0] * 255;
      data[i + 1] = c[1] * 255;
      data[i + 2] = c[2] * 255;
      data[i + 3] = 255;
    }
  }
  return data;
};

const hex = (value) => {
  const n = parseInt(value.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const PALETTES = {
  brass: [hex('#3b2208'), hex('#c4902c'), hex('#fff0b4'), { gloss: 1 }],
  ivory: [hex('#9a8f78'), hex('#e9dfc6'), hex('#fffbef'), { gloss: 0.35, flat: 0.45 }],
  glass: [hex('#9fb4bd'), hex('#e6f1f4'), hex('#ffffff'), { gloss: 1.2, flat: 0.5, rim: 0.7 }],
};

const makeMatcap = (name) => {
  const [dark, base, light, options] = PALETTES[name];
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  image.data.set(matcapPixels(size, dark, base, light, options));
  ctx.putImageData(image, 0, 0);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
};

const place = (geometry, x, y, z, scale = [1, 1, 1]) => {
  const matrix = new Matrix4();
  matrix.makeScale(scale[0], scale[1], scale[2]);
  matrix.setPosition(x, y, z);
  const copy = geometry.clone();
  copy.applyMatrix4(matrix);
  return copy;
};

const spin = (geometry, angle) => geometry.applyMatrix4(new Matrix4().makeRotationY(angle));

const lathe = (profile, segments = 20) =>
  new LatheGeometry(
    profile
      .slice()
      .sort((a, b) => a[1] - b[1])
      .map(([r, y]) => new Vector2(r, y)),
    segments
  );

const armCurve = (index, reach, hubY) => {
  const points = [];
  const loops =
    index % 2 === 0
      ? [{ at: 0.36, width: 0.22, size: 0.075 }]
      : [
          { at: 0.3, width: 0.16, size: 0.05 },
          { at: 0.58, width: 0.2, size: 0.07 },
        ];
  const steps = 110;

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    let u = 0.07 + (reach - 0.07) * t;
    let v = hubY - 0.13 * Math.sin(Math.PI * Math.min(1, t * 0.85)) + 0.2 * t ** 2.4;
    loops.forEach((loop) => {
      const phase = Math.min(1, Math.max(0, (t - (loop.at - loop.width / 2)) / loop.width));
      const angle = phase * Math.PI * 2;
      u += loop.size * Math.sin(angle);
      v += loop.size * (1 - Math.cos(angle));
    });
    points.push(new Vector3(u, v, 0));
  }
  return { curve: new CatmullRomCurve3(points), tip: points[points.length - 1] };
};

const buildModel = () => {
  const brass = [];
  const ivory = [];
  const bulbs = [];
  const glass = [];
  const glowPoints = [];

  brass.push(place(new CylinderGeometry(0.009, 0.009, 0.3, 6), 0, -0.15, 0));
  [-0.04, -0.12, -0.2].forEach((y) => brass.push(place(new SphereGeometry(0.02, 10, 8), 0, y, 0, [1, 1.25, 1])));
  brass.push(place(new SphereGeometry(0.04, 12, 8), 0, -0.31, 0, [1, 0.7, 1]));

  const leafCurve = new CatmullRomCurve3([
    new Vector3(0.015, -0.3, 0),
    new Vector3(0.075, -0.255, 0),
    new Vector3(0.14, -0.27, 0),
    new Vector3(0.19, -0.35, 0),
  ]);
  const leaf = new TubeGeometry(leafCurve, 14, 0.008, 6, false);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    brass.push(spin(leaf.clone(), angle));
    const tipX = Math.cos(angle) * 0.19;
    const tipZ = -Math.sin(angle) * 0.19;
    brass.push(place(new SphereGeometry(0.014, 8, 6), tipX, -0.355, tipZ, [1, 1.9, 1]));
  }

  const cage = new TubeGeometry(
    new CatmullRomCurve3(
      Array.from({ length: 30 }, (_, i) => {
        const t = i / 29;
        return new Vector3(0.03 + 0.2 * Math.sin(Math.PI * t) ** 0.9 * (1 - 0.35 * t), -0.34 - 0.5 * t, 0);
      })
    ),
    40,
    0.01,
    6,
    false
  );
  for (let i = 0; i < 8; i += 1) brass.push(spin(cage.clone(), ((i + 0.5) / 8) * Math.PI * 2));

  brass.push(
    lathe(
      [
        [0.0, -0.78],
        [0.065, -0.8],
        [0.095, -0.84],
        [0.13, -0.885],
        [0.095, -0.935],
        [0.065, -0.96],
        [0.08, -0.99],
        [0.04, -1.02],
        [0.0, -1.03],
      ],
      24
    )
  );
  brass.push(lathe([[0.0, -1.05], [0.04, -1.05], [0.05, -1.03], [0.03, -1.01]], 16));
  glass.push(place(new SphereGeometry(0.055, 20, 16), 0, -1.1, 0));

  const cup = lathe(
    [
      [0.0, 0.0],
      [0.026, 0.0],
      [0.048, 0.016],
      [0.034, 0.034],
      [0.02, 0.04],
      [0.0, 0.04],
    ],
    14
  );
  const candle = new CylinderGeometry(0.014, 0.014, 0.085, 10);
  const bulb = lathe(
    [
      [0.0, 0.0],
      [0.011, 0.006],
      [0.016, 0.026],
      [0.012, 0.056],
      [0.005, 0.082],
      [0.0, 0.094],
    ],
    10
  );

  const reach = 0.62;
  const hubY = -0.86;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const { curve, tip } = armCurve(i, reach, hubY);
    brass.push(spin(new TubeGeometry(curve, 96, 0.0095, 5, false), angle));
    brass.push(spin(place(cup, tip.x, tip.y - 0.012, 0), angle));
    ivory.push(spin(place(candle, tip.x, tip.y + 0.07, 0), angle));
    bulbs.push(spin(place(bulb, tip.x, tip.y + 0.112, 0), angle));
    glowPoints.push(Math.cos(angle) * tip.x, tip.y + 0.17, -Math.sin(angle) * tip.x);
  }

  const finish = (list) => {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    return merged;
  };

  return {
    brass: finish(brass),
    ivory: finish(ivory),
    bulbs: finish(bulbs),
    glass: finish(glass),
    glowPoints: new Float32Array(glowPoints),
  };
};

export { buildModel };

let sharedModel = null;
const getModel = () => {
  if (!sharedModel) sharedModel = buildModel();
  return sharedModel;
};

const makeGlow = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,236,180,0.95)');
  gradient.addColorStop(0.3, 'rgba(255,214,130,0.35)');
  gradient.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
};

let sharedResources = null;
const getResources = () => {
  if (!sharedResources) {
    sharedResources = {
      brass: makeMatcap('brass'),
      ivory: makeMatcap('ivory'),
      glass: makeMatcap('glass'),
      glow: makeGlow(),
    };
  }
  return sharedResources;
};

const Chandelier = ({ position, scale = 1 }) => {
  const model = useMemo(getModel, []);
  const res = useMemo(getResources, []);

  return (
    <group position={position} scale={scale}>
      <mesh geometry={model.brass}>
        <meshMatcapMaterial matcap={res.brass} side={DoubleSide} toneMapped={false} />
      </mesh>
      <mesh geometry={model.ivory}>
        <meshMatcapMaterial matcap={res.ivory} toneMapped={false} />
      </mesh>
      <mesh geometry={model.glass}>
        <meshMatcapMaterial matcap={res.glass} toneMapped={false} transparent opacity={0.92} />
      </mesh>
      <mesh geometry={model.bulbs}>
        <meshBasicMaterial color="#fff4d2" toneMapped={false} />
      </mesh>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[model.glowPoints, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={res.glow}
          size={0.3}
          transparent
          opacity={0.75}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
      <sprite position={[0, -0.75, 0]} scale={[1.5, 1.5, 1]}>
        <spriteMaterial
          map={res.glow}
          transparent
          opacity={0.3}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
};

export default Chandelier;