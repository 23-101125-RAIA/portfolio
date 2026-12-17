import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, useLoader } from '@react-three/fiber';
import { XROrigin, useXR, useXRInputSourceState } from '@react-three/xr';
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';
import useFramedTexture from './useFramedTexture';
import { getFrame } from './galleryLayout';
import VRText from './VRText';
import ProjectPopup from './VRProjectPopup';
import EndPiece from './VREndPiece';
import VRIntro, { CloseButton, InfoButton } from './VRIntro';
import Chandelier from './VRChandelier';
import Boundary, { boundaryState, BOUNDARY_RADIUS } from './VRBoundary';
import { preloadProjects } from './projectInfo';
import { enterVRMusic, leaveVRMusic, playClick, playHover, preloadClick } from './vrSound';
import {
  HALF_WIDTH,
  HALL_HEIGHT,
  WAINSCOT_HEIGHT,
  flatGeometry,
  headingAt,
  lateralOffset,
  nearestParam,
  offsetPoint,
  paramAtArc,
  pathPoint,
  tangentAt,
  wallGeometry,
} from './vrPath';
import wallImg from '../../assets/imgs/wall.png';
import patternImg from '../../assets/imgs/bg-pattern.png';

const FRAME_HEIGHT = 2;
const FRAME_MAX_WIDTH = 2;
const TEXT_GAP = 0.35;
const TEXT_WIDTH = 2.0;
const WALL_INSET = 0.06;
const PILASTER_INSET = 0.1;

const BAY_BEFORE = FRAME_MAX_WIDTH / 2 + 1.7;
const BAY_AFTER = FRAME_MAX_WIDTH / 2 + TEXT_GAP + TEXT_WIDTH + 1.7;
const SPACING_T = BAY_BEFORE + BAY_AFTER;
const FIRST_T = 4.2;
const START_T = 0.8;
const MIN_T = 0.3;
const END_MARGIN = 0.6;
const PHYSICAL_GAIN = 5;
const EYE_HEIGHT = 1.45;

const MOVE_SPEED = 2.2;
const SNAP_ANGLE = Math.PI / 6;
const WALL_CLEARANCE = 0.55;
const HAND_DEADZONE = 0.04;
const HAND_RANGE = 0.15;
const PINCH_ON = 0.022;
const PINCH_OFF = 0.04;
const CLICK_COOLDOWN = 250;
const INTRO_DISTANCE = 2;
const INTRO_HEIGHT = 1.35;

const XR_MIN_T = 0.8;
const END_STOP = 1.1;
const VIEW_AHEAD = 0.9;
const CARD_AHEAD = 2.0;
const CARD_LATERAL = 2.1;
const FRAME_CENTER_Y = 2.05;
const FADE_TIME = 0.22;
const FADE_HOLD_FRAMES = 3;

const READ_MORE_W = 0.85;
const READ_MORE_GAP = 0.12;
const READ_MORE_CANVAS_W = 560;
const READ_MORE_CANVAS_H = 222;
const READ_MORE_H = (READ_MORE_W * READ_MORE_CANVAS_H) / READ_MORE_CANVAS_W;

const moveGuard = { active: false, releasedAt: 0 };
const focusState = { request: null, fade: 0, hold: 0 };

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

const releaseFocus = () => {
  const request = focusState.request;
  if (!request) return;
  focusState.request = null;
  request.onArrive();
};

const TEXT_TITLE_Y = 2.75;
const TEXT_SUBTITLE_Y = 2.68;
const TEXT_DESC_Y = 2.5;

const TITLE_SIZE = 0.27;
const TITLE_LINE_HEIGHT = 1.1;
const TITLE_CHARS_PER_LINE = 13;

const WALL_TILE_HEIGHT = WAINSCOT_HEIGHT;
const PATTERN_TILE_HEIGHT = 1.4;

const CHANDELIER_GAP = 12.3;
const PANEL_SIZE = 1.87;
const CHANDELIER_HEIGHT = 1.5;

const DUST_COUNT = 60;
const LOOKAHEAD = 15;
const POPUP_OUT = 2.4;
const CLOSE_AHEAD = 3.2;
const CLOSE_BEHIND = 2.6;
const CLOSE_FAR = 9;
const POPUP_HEIGHT = 1.5;
const TEXT_HIT_BOTTOM = 1.55;

const itemSide = (index) => (index % 2 === 0 ? 1 : -1);
const itemT = (index) => FIRST_T + Math.floor(index / 2) * SPACING_T;
const RUNNER_WIDTH = 2;

const BODY_FONT = '"Philosopher", serif';

const COLORS = {
  beige: '#f2e3bd',
  wall: '#e6d6a8',
  wallTint: '#fff5cc',
  wood: '#7a4c2a',
  woodDark: '#4a2c17',
  plaster: '#f6ebcf',
  green: '#1f6044',
  greenDark: '#123f2b',
  burgundy: '#5a0f1a',
  runner: '#7f1726',
  gold: '#cfa05a',
  gray: '#3f8a67',
  black: '#000000',
  plum: '#8a1a2c',
  plumDark: '#4a0a16',
  glow: '#ffd28a',
};

const PILASTER_FACES = [
  COLORS.woodDark,
  COLORS.woodDark,
  COLORS.gold,
  COLORS.woodDark,
  COLORS.wood,
  COLORS.woodDark,
];

const splitTitle = (title = '') => {
  const [no, ...rest] = title.split(' / ');
  return rest.length ? { no, name: rest.join(' / ') } : { no: '', name: title };
};

const useGlowTexture = () =>
  useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 112);
    for (let i = 0; i <= 12; i += 1) {
      const p = i / 12;
      const falloff = (1 - p) ** 2 * (1 + 2 * p);
      gradient.addColorStop(p, `rgba(255,255,255,${(falloff * falloff).toFixed(4)})`);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);

const FLOOR_TONES = ['#a97c4d', '#9a6e42', '#b08556', '#946a3f'];
const PLANK_WIDTH = 0.28;
const PLANK_COUNT = 4;

const useFloorTexture = () =>
  useMemo(() => {
    const size = 512;
    const plank = size / PLANK_COUNT;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    for (let i = 0; i < PLANK_COUNT; i += 1) {
      const joint = Math.floor(((i * 0.37 + 0.18) % 1) * size);
      ctx.fillStyle = FLOOR_TONES[i % FLOOR_TONES.length];
      ctx.fillRect(i * plank, 0, plank, joint);
      ctx.fillStyle = FLOOR_TONES[(i + 2) % FLOOR_TONES.length];
      ctx.fillRect(i * plank, joint, plank, size - joint);

      for (let k = 0; k < 9; k += 1) {
        const x = i * plank + 6 + Math.random() * (plank - 12);
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(60,35,15,0.14)' : 'rgba(255,225,170,0.1)';
        ctx.fillRect(x, 0, 1 + Math.random() * 2, size);
      }

      ctx.fillStyle = 'rgba(45,25,10,0.55)';
      ctx.fillRect(i * plank, joint - 1, plank, 3);
      ctx.fillRect(i * plank, 0, 3, size);
    }

    const texture = new CanvasTexture(canvas);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set((HALF_WIDTH * 2) / (PLANK_WIDTH * PLANK_COUNT), 1 / (PLANK_WIDTH * PLANK_COUNT));
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);

const FloorTiles = ({ geometry }) => {
  const texture = useFloorTexture();

  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <meshBasicMaterial map={texture} side={DoubleSide} toneMapped={false} />
    </mesh>
  );
};

const usePlasterTexture = () =>
  useMemo(() => {
    const size = 512;
    const inset = 36;
    const inner = size - inset * 2;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = COLORS.plaster;
    ctx.fillRect(0, 0, size, size);

    const fill = ctx.createLinearGradient(0, inset, 0, size - inset);
    fill.addColorStop(0, '#ecdcb2');
    fill.addColorStop(1, '#e4d19f');
    ctx.fillStyle = fill;
    ctx.fillRect(inset, inset, inner, inner);

    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(90,60,20,0.28)';
    ctx.beginPath();
    ctx.moveTo(inset, size - inset);
    ctx.lineTo(inset, inset);
    ctx.lineTo(size - inset, inset);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(size - inset, inset);
    ctx.lineTo(size - inset, size - inset);
    ctx.lineTo(inset, size - inset);
    ctx.stroke();

    const texture = new CanvasTexture(canvas);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set((HALF_WIDTH * 2) / PANEL_SIZE, 1 / PANEL_SIZE);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);

const useRoseTexture = () =>
  useMemo(() => {
    const size = 256;
    const c = size / 2;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.beginPath();
    ctx.arc(c, c, c - 6, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.plaster;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = COLORS.gold;
    ctx.stroke();

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);

const PlasterCeiling = ({ geometry }) => {
  const texture = usePlasterTexture();

  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <meshBasicMaterial map={texture} side={DoubleSide} toneMapped={false} />
    </mesh>
  );
};

const CeilingRoses = ({ ts }) => {
  const texture = useRoseTexture();

  return ts.map((t) => {
    const p = pathPoint(t);
    return (
      <mesh key={t} position={[p.x, HALL_HEIGHT - 0.02, p.z]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.2, 1.2]} />
        <meshBasicMaterial
          map={texture}
          transparent
          alphaTest={0.05}
          side={DoubleSide}
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
    );
  });
};

const useWrapTexture = (url) => {
  const base = useLoader(TextureLoader, url);
  const gl = useThree((state) => state.gl);

  return useMemo(() => {
    const t = base.clone();
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = gl.capabilities.getMaxAnisotropy();
    t.needsUpdate = true;
    return t;
  }, [base, gl]);
};

const useTiledTexture = (url, width, height, tileHeight) => {
  const base = useLoader(TextureLoader, url);
  const gl = useThree((state) => state.gl);

  return useMemo(() => {
    const aspect = base.image.width / base.image.height;
    const tileWidth = tileHeight * aspect;
    const t = base.clone();
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = gl.capabilities.getMaxAnisotropy();
    t.repeat.set(width / tileWidth, height / tileHeight);
    t.needsUpdate = true;
    return t;
  }, [base, gl, width, height, tileHeight]);
};

const TiledPlane = ({ url, width, height, tileHeight, backColor, position, tint = '#ffffff' }) => {
  const texture = useTiledTexture(url, width, height, tileHeight);

  return (
    <group position={position}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={backColor} />
      </mesh>
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={texture}
          color={tint}
          transparent
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </group>
  );
};

const Strip = ({ width, height, color, position }) => (
  <mesh position={position}>
    <planeGeometry args={[width, height]} />
    <meshBasicMaterial color={color} polygonOffset polygonOffsetFactor={-2} />
  </mesh>
);

const CapWall = ({ position, rotation }) => {
  const width = HALF_WIDTH * 2;
  const upperHeight = HALL_HEIGHT - WAINSCOT_HEIGHT;

  return (
    <group position={position} rotation={rotation}>
      <TiledPlane
        url={wallImg}
        width={width}
        height={WAINSCOT_HEIGHT}
        tileHeight={WALL_TILE_HEIGHT}
        backColor={COLORS.green}
        position={[0, WAINSCOT_HEIGHT / 2, 0]}
      />
      <TiledPlane
        url={patternImg}
        width={width}
        height={upperHeight}
        tileHeight={PATTERN_TILE_HEIGHT}
        backColor={COLORS.wall}
        tint={COLORS.wallTint}
        position={[0, WAINSCOT_HEIGHT + upperHeight / 2, 0]}
      />
      <Strip width={width} height={0.06} color={COLORS.gold} position={[0, WAINSCOT_HEIGHT, 0.01]} />
      <Strip width={width} height={0.22} color={COLORS.gold} position={[0, HALL_HEIGHT - 0.11, 0.01]} />
    </group>
  );
};

const CurvedBand = ({ url, backColor, length, side, y0, y1, tileHeight, tint = '#ffffff' }) => {
  const texture = useWrapTexture(url);
  const tileWidth = (tileHeight * texture.image.width) / texture.image.height;
  const geometry = useMemo(
    () => wallGeometry(length, side, y0, y1, tileWidth, tileHeight),
    [length, side, y0, y1, tileWidth, tileHeight]
  );

  return (
    <group>
      <mesh geometry={geometry} frustumCulled={false}>
        <meshBasicMaterial color={backColor} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry} frustumCulled={false}>
        <meshBasicMaterial
          map={texture}
          color={tint}
          transparent
          toneMapped={false}
          side={DoubleSide}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </group>
  );
};

const Surface = ({ geometry, color, layer = 0 }) => (
  <mesh geometry={geometry} frustumCulled={false}>
    <meshBasicMaterial
      color={color}
      side={DoubleSide}
      polygonOffset={layer > 0}
      polygonOffsetFactor={-layer}
      polygonOffsetUnits={-layer}
    />
  </mesh>
);

const Hall = ({ length }) => {
  const g = useMemo(() => {
    const edge = HALF_WIDTH - 0.01;
    const half = RUNNER_WIDTH / 2;
    return {
      floor: flatGeometry(length, HALF_WIDTH, -HALF_WIDTH, 0),
      runner: flatGeometry(length, half, -half, 0.004),
      trimLeft: flatGeometry(length, half, half - 0.05, 0.006),
      trimRight: flatGeometry(length, -(half - 0.05), -half, 0.006),
      ceiling: flatGeometry(length, HALF_WIDTH, -HALF_WIDTH, HALL_HEIGHT),
      railLeft: wallGeometry(length, edge, WAINSCOT_HEIGHT - 0.03, WAINSCOT_HEIGHT + 0.03, 1, 1),
      railRight: wallGeometry(length, -edge, WAINSCOT_HEIGHT - 0.03, WAINSCOT_HEIGHT + 0.03, 1, 1),
      crownLeft: wallGeometry(length, edge, HALL_HEIGHT - 0.22, HALL_HEIGHT, 1, 1),
      crownRight: wallGeometry(length, -edge, HALL_HEIGHT - 0.22, HALL_HEIGHT, 1, 1),
    };
  }, [length]);

  const start = pathPoint(0);
  const end = pathPoint(length);

  return (
    <>
      <FloorTiles geometry={g.floor} />
      <Surface geometry={g.runner} color={COLORS.runner} layer={1} />
      <Surface geometry={g.trimLeft} color={COLORS.gold} layer={2} />
      <Surface geometry={g.trimRight} color={COLORS.gold} layer={2} />

      <PlasterCeiling geometry={g.ceiling} />
      <Surface geometry={g.railLeft} color={COLORS.gold} layer={3} />
      <Surface geometry={g.railRight} color={COLORS.gold} layer={3} />
      <Surface geometry={g.crownLeft} color={COLORS.gold} layer={3} />
      <Surface geometry={g.crownRight} color={COLORS.gold} layer={3} />

      <Suspense fallback={null}>
        {[1, -1].map((side) => (
          <React.Fragment key={side}>
            <CurvedBand
              url={wallImg}
              backColor={COLORS.green}
              length={length}
              side={side * HALF_WIDTH}
              y0={0}
              y1={WAINSCOT_HEIGHT}
              tileHeight={WALL_TILE_HEIGHT}
            />
            <CurvedBand
              url={patternImg}
              backColor={COLORS.wall}
              tint={COLORS.wallTint}
              length={length}
              side={side * HALF_WIDTH}
              y0={WAINSCOT_HEIGHT}
              y1={HALL_HEIGHT}
              tileHeight={PATTERN_TILE_HEIGHT}
            />
          </React.Fragment>
        ))}
        <CapWall position={[start.x, 0, start.z]} rotation={[0, headingAt(0) + Math.PI, 0]} />
        <CapWall position={[end.x, 0, end.z]} rotation={[0, headingAt(length), 0]} />
      </Suspense>
    </>
  );
};

const Pilaster = ({ t, side }) => {
  const lateral = side * (HALF_WIDTH - PILASTER_INSET);
  const p = offsetPoint(t, lateral);
  const height = HALL_HEIGHT - 0.22;

  return (
    <group position={[p.x, 0, p.z]} rotation={[0, headingAt(t) + (side * Math.PI) / 2, 0]}>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[0.32, height, 0.2]} />
        {PILASTER_FACES.map((color, i) => (
          <meshBasicMaterial key={i} attach={`material-${i}`} color={color} />
        ))}
      </mesh>
      <mesh position={[0, 0.07, 0.02]}>
        <boxGeometry args={[0.44, 0.14, 0.26]} />
        <meshBasicMaterial color={COLORS.gold} />
      </mesh>
      <mesh position={[0, height - 0.07, 0.02]}>
        <boxGeometry args={[0.44, 0.14, 0.26]} />
        <meshBasicMaterial color={COLORS.gold} />
      </mesh>
    </group>
  );
};

const Billboard = ({ position, children }) => {
  const ref = useRef();
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new Vector3(), []);

  useFrame(() => {
    if (!ref.current) return;
    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    cam.getWorldPosition(target);
    ref.current.rotation.y = Math.atan2(
      target.x - ref.current.position.x,
      target.z - ref.current.position.z
    );
  });

  return (
    <group ref={ref} position={position}>
      {children}
    </group>
  );
};

const Chandeliers = ({ ts }) => {
  const y = HALL_HEIGHT - 0.08;

  return ts.map((t) => {
    const p = pathPoint(t);
    return <Chandelier key={t} position={[p.x, y, p.z]} scale={CHANDELIER_HEIGHT / 1.25} />;
  });
};

const Dust = ({ endT, glow }) => {
  const ref = useRef();
  const data = useMemo(() => {
    const base = new Float32Array(DUST_COUNT * 3);
    const phase = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const t = Math.random() * endT;
      const lateral = (Math.random() * 2 - 1) * (HALF_WIDTH - 0.3);
      const p = offsetPoint(t, lateral);
      base[i * 3] = p.x;
      base[i * 3 + 1] = 0.4 + Math.random() * (HALL_HEIGHT - 0.8);
      base[i * 3 + 2] = p.z;
      phase[i] = Math.random() * Math.PI * 2;
    }
    return { base, phase, positions: base.slice() };
  }, [endT]);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    for (let i = 0; i < DUST_COUNT; i += 1) {
      data.positions[i * 3] = data.base[i * 3] + Math.sin(time * 0.2 + data.phase[i]) * 0.2;
      data.positions[i * 3 + 1] = data.base[i * 3 + 1] + Math.sin(time * 0.3 + data.phase[i] * 1.7) * 0.15;
    }
    if (ref.current) ref.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={glow}
        color={COLORS.glow}
        size={0.09}
        transparent
        opacity={0.85}
        depthWrite={false}
        blending={AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
};

const getFrameSize = (aspect) => {
  if (!aspect) return { width: 1.4, height: FRAME_HEIGHT };
  const height = Math.min(FRAME_HEIGHT, FRAME_MAX_WIDTH / aspect);
  return { width: height * aspect, height };
};

const VRFrame = ({ layers, width, height, y }) => (
  <>
    {layers.photoTexture && (
      <mesh position={[0, y, 0]} renderOrder={1}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={layers.photoTexture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    )}
    {layers.frameTexture && (
      <mesh position={[0, y, 0.008]} renderOrder={2}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={layers.frameTexture} transparent alphaTest={0.02} toneMapped={false} />
      </mesh>
    )}
  </>
);

const readMoreTextures = { promise: null, normal: null, hover: null };

const roundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
};

const drawReadMore = (hover) => {
  const canvas = document.createElement('canvas');
  canvas.width = READ_MORE_CANVAS_W;
  canvas.height = READ_MORE_CANVAS_H;
  const ctx = canvas.getContext('2d');
  const w = READ_MORE_CANVAS_W;
  const h = READ_MORE_CANVAS_H - 22;
  const r = h / 2;

  roundedRect(ctx, 6, 18, w - 12, h - 8, r - 4);
  ctx.fillStyle = '#440103';
  ctx.fill();

  roundedRect(ctx, 6, 6, w - 12, h - 8, r - 4);
  ctx.fillStyle = hover ? '#fff3da' : '#9a0004';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#440103';
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = hover ? 'rgba(107,0,3,0.55)' : 'rgba(255,243,218,0.55)';
  roundedRect(ctx, 20, 20, w - 40, h - 36, r - 18);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = hover ? '#440103' : '#fff3da';
  ctx.font = `bold 72px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Read more', w / 2, 6 + (h - 8) / 2 + 3);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const loadReadMoreTextures = () => {
  if (!readMoreTextures.promise) {
    readMoreTextures.promise = document.fonts
      .load(`bold 72px ${BODY_FONT}`)
      .catch(() => {})
      .then(() => {
        readMoreTextures.normal = drawReadMore(false);
        readMoreTextures.hover = drawReadMore(true);
        return readMoreTextures;
      });
  }
  return readMoreTextures.promise;
};

const useReadMoreTextures = () => {
  const [ready, setReady] = useState(Boolean(readMoreTextures.normal));

  useEffect(() => {
    let alive = true;
    loadReadMoreTextures().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return ready ? readMoreTextures : null;
};

const ReadMoreButton = ({ y, onPress }) => {
  const textures = useReadMoreTextures();
  const inXR = useXR((state) => Boolean(state.session));
  const [hover, setHover] = useState(false);

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    []
  );

  if (!textures) return null;

  return (
    <group position={[READ_MORE_W / 2, y - READ_MORE_H / 2, 0.05]} scale={hover ? 1.04 : 1}>
      <mesh renderOrder={3} raycast={() => null}>
        <planeGeometry args={[READ_MORE_W, READ_MORE_H]} />
        <meshBasicMaterial
          map={hover ? textures.hover : textures.normal}
          transparent
          alphaTest={0.02}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[0, 0, 0.02]}
        onClick={(event) => {
          if (!inXR && event.delta > 8) return;
          if (moveGuard.active || performance.now() - moveGuard.releasedAt < CLICK_COOLDOWN) return;
          event.stopPropagation();
          playClick();
          onPress();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          playHover();
          setHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
      >
        <planeGeometry args={[READ_MORE_W + 0.08, READ_MORE_H + 0.08]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

const FocusFade = () => {
  const ref = useRef();
  const material = useRef();
  const gl = useThree((state) => state.gl);
  const position = useMemo(() => new Vector3(), []);
  const rotation = useMemo(() => new Quaternion(), []);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh || !material.current) return;
    const amount = gl.xr.isPresenting ? focusState.fade : 0;
    mesh.visible = amount > 0.001;
    if (!mesh.visible) return;
    const cam = gl.xr.getCamera();
    cam.getWorldPosition(position);
    cam.getWorldQuaternion(rotation);
    mesh.position.copy(position);
    mesh.quaternion.copy(rotation);
    mesh.translateZ(-0.3);
    material.current.opacity = amount;
  });

  return (
    <mesh ref={ref} visible={false} renderOrder={3000} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial
        ref={material}
        color={COLORS.beige}
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
};

const VRItem = ({ item, index, glow, isLast, loadPhoto, onSelect, onFocus }) => {
  const inXR = useXR((state) => Boolean(state.session));
  const layers = useFramedTexture(getFrame(index), loadPhoto ? item.image_url : null);
  const [hover, setHover] = useState(false);
  const side = itemSide(index);
  const lateral = side * (HALF_WIDTH - WALL_INSET);
  const t = itemT(index);
  const { no, name } = splitTitle(item.title);
  const subtitle = [no, item.subtitle].filter(Boolean).join('  ·  ');

  const { width, height } = getFrameSize(layers.aspect);
  const titleLines = Math.min(3, Math.max(1, Math.ceil((name || '').length / TITLE_CHARS_PER_LINE)));
  const titleTop = TEXT_TITLE_Y + titleLines * TITLE_SIZE * TITLE_LINE_HEIGHT;
  const frameY = titleTop - height / 2;
  const [descHeight, setDescHeight] = useState(0);
  const glowMaterial = useRef();

  useFrame((_, delta) => {
    const material = glowMaterial.current;
    if (!material) return;
    const goal = hover ? 0.9 : 0.6;
    material.opacity += (goal - material.opacity) * Math.min(1, delta * 6);
  });
  const readMoreY = item.description
    ? TEXT_DESC_Y - (descHeight || 0.4) - READ_MORE_GAP
    : TEXT_SUBTITLE_Y - 0.2 - READ_MORE_GAP;

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    []
  );

  const hitProps = {
    onClick: (event) => {
      if (!inXR && event.delta > 8) return;
      if (moveGuard.active || performance.now() - moveGuard.releasedAt < CLICK_COOLDOWN) return;
      event.stopPropagation();
      playClick();
      onSelect(index);
    },
    onPointerOver: (event) => {
      event.stopPropagation();
      setHover(true);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      setHover(false);
      document.body.style.cursor = '';
    },
  };

  const place = useMemo(() => {
    const frameSpot = offsetPoint(t, lateral);
    const reach = width / 2 + TEXT_GAP + (side > 0 ? 0 : TEXT_WIDTH);
    const textStart = paramAtArc(t, lateral, reach);
    const textMid = paramAtArc(t, lateral, reach + (side > 0 ? TEXT_WIDTH / 2 : -TEXT_WIDTH / 2));
    const textSpot = offsetPoint(textStart, lateral);
    const before = paramAtArc(t, lateral, -BAY_BEFORE);
    const after = paramAtArc(t, lateral, BAY_AFTER);
    return {
      frame: { position: [frameSpot.x, 0, frameSpot.z], rotation: [0, headingAt(t) + (side * Math.PI) / 2, 0] },
      text: { position: [textSpot.x, 0, textSpot.z], rotation: [0, headingAt(textMid) + (side * Math.PI) / 2, 0] },
      before,
      after,
    };
  }, [t, lateral, side, width]);

  return (
    <>
      <Pilaster t={place.before} side={side} />
      {isLast && <Pilaster t={place.after} side={side} />}

      <group position={place.frame.position} rotation={place.frame.rotation}>
        <mesh position={[0, frameY, -0.02]} raycast={() => null}>
          <planeGeometry args={[width + 2.4, height + 2.2]} />
          <meshBasicMaterial
            ref={glowMaterial}
            map={glow}
            color={COLORS.glow}
            transparent
            opacity={0.6}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        <VRFrame layers={layers} width={width} height={height} y={frameY} />

        <mesh position={[0, frameY, 0.03]} {...hitProps}>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        <mesh position={[0, frameY + height / 2 + 0.12, 0.05]}>
          <boxGeometry args={[Math.min(1.2, width * 0.6), 0.05, 0.1]} />
          <meshBasicMaterial color={COLORS.gold} />
        </mesh>

        <mesh position={[0, 0.015, 1.5]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[width + 1.4, 3]} />
          <meshBasicMaterial
            map={glow}
            color={COLORS.glow}
            transparent
            opacity={0.7}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      <group position={place.text.position} rotation={place.text.rotation}>
        <mesh
          position={[TEXT_WIDTH / 2, (titleTop + TEXT_HIT_BOTTOM) / 2, 0.03]}
          {...hitProps}
        >
          <planeGeometry args={[TEXT_WIDTH + 0.2, titleTop - TEXT_HIT_BOTTOM]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {name && (
          <VRText
            text={name}
            font={BODY_FONT}
            weight="bold"
            size={TITLE_SIZE}
            color={COLORS.green}
            maxWidth={TEXT_WIDTH}
            lineHeight={TITLE_LINE_HEIGHT}
            align="left"
            anchorY="bottom"
            position={[0, TEXT_TITLE_Y, 0.02]}
          />
        )}

        {subtitle && (
          <VRText
            text={subtitle}
            font={BODY_FONT}
            size={0.12}
            color={COLORS.gray}
            maxWidth={TEXT_WIDTH}
            align="left"
            anchorY="top"
            position={[0, TEXT_SUBTITLE_Y, 0.02]}
          />
        )}

        {item.description && (
          <VRText
            text={item.description}
            font={BODY_FONT}
            size={0.095}
            color={COLORS.black}
            maxWidth={TEXT_WIDTH}
            lineHeight={1.4}
            align="left"
            anchorY="top"
            position={[0, TEXT_DESC_Y, 0.02]}
            onSize={(_, h) => setDescHeight(h)}
          />
        )}

        <ReadMoreButton y={readMoreY} onPress={() => onFocus(index)} />
      </group>
    </>
  );
};

const DesktopRig = ({ minT, maxT }) => {
  const session = useXR((state) => state.session);
  const camera = useThree((state) => state.camera);
  const domElement = useThree((state) => state.gl.domElement);
  const look = useRef({ yaw: 0, pitch: 0 });
  const targetT = useRef(START_T);
  const currentT = useRef(START_T);
  const heading = useRef(headingAt(START_T));
  const held = useRef({ fwd: false, back: false });

  useEffect(() => {
    if (session) return undefined;

    let dragging = false;

    const walk = (delta) => {
      targetT.current = Math.max(minT, Math.min(maxT, targetT.current + delta));
    };

    const keyDir = (key) => {
      if (['ArrowUp', 'w', 'W'].includes(key)) return 1;
      if (['ArrowDown', 's', 'S'].includes(key)) return -1;
      return 0;
    };

    const onDown = () => {
      dragging = true;
      if (focusState.request) focusState.request.lookFree = true;
    };

    const onUp = () => {
      dragging = false;
    };

    const onMove = (e) => {
      if (!dragging) return;
      look.current.yaw -= e.movementX * 0.004;
      look.current.pitch = Math.max(-0.8, Math.min(0.8, look.current.pitch - e.movementY * 0.004));
    };

    const onWheel = (e) => {
      e.preventDefault();
      releaseFocus();
      walk(e.deltaY * 0.012);
    };

    const onKey = (e) => {
      const dir = keyDir(e.key);
      if (!dir) return;
      releaseFocus();
      held.current[dir > 0 ? 'fwd' : 'back'] = true;
    };

    const onKeyUp = (e) => {
      const dir = keyDir(e.key);
      if (!dir) return;
      held.current[dir > 0 ? 'fwd' : 'back'] = false;
    };

    const onBlur = () => {
      held.current.fwd = false;
      held.current.back = false;
    };

    domElement.addEventListener('pointerdown', onDown);
    domElement.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      domElement.removeEventListener('pointerdown', onDown);
      domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      held.current.fwd = false;
      held.current.back = false;
    };
  }, [session, domElement, minT, maxT]);

  useFrame(() => {
    if (session) return;
    const focus = focusState.request;
    if (focus) {
      if (!focus.desktop) {
        focus.desktop = true;
        targetT.current = Math.max(minT, Math.min(maxT, focus.viewT));
        focus.yaw = look.current.yaw + wrapAngle(focus.heading - headingAt(focus.viewT) - look.current.yaw);
      }
      if (!focus.lookFree) {
        look.current.yaw += (focus.yaw - look.current.yaw) * 0.08;
        look.current.pitch += (focus.pitch - look.current.pitch) * 0.08;
      }
      const arrived = Math.abs(currentT.current - targetT.current) < 0.04;
      const facing = focus.lookFree || Math.abs(focus.yaw - look.current.yaw) < 0.03;
      if (arrived && facing) releaseFocus();
    }
    const dir = (held.current.fwd ? 1 : 0) - (held.current.back ? 1 : 0);
    if (dir !== 0) {
      targetT.current = Math.max(minT, Math.min(maxT, currentT.current + dir * 0.5));
    } else if (held.current.wasMoving) {
      targetT.current = currentT.current;
    }
    held.current.wasMoving = dir !== 0;
    currentT.current += (targetT.current - currentT.current) * 0.08;
    heading.current += (headingAt(currentT.current) - heading.current) * 0.12;
    const point = pathPoint(currentT.current);
    camera.position.set(point.x, EYE_HEIGHT, point.z);
    camera.rotation.set(look.current.pitch, heading.current + look.current.yaw, 0, 'YXZ');
  });

  return null;
};

const headWorld = (origin, a) => {
  const cos = Math.cos(origin.rotation.y);
  const sin = Math.sin(origin.rotation.y);
  return {
    x: origin.position.x + a.x * cos + a.z * sin,
    z: origin.position.z - a.x * sin + a.z * cos,
  };
};

const facingOf = (q) => {
  const fx = -2 * (q.w * q.y + q.x * q.z);
  const fz = -1 + 2 * (q.x * q.x + q.y * q.y);
  return Math.atan2(-fx, -fz);
};

const floorLift = (a) => (a.y > EYE_HEIGHT ? EYE_HEIGHT - a.y : 0);

const alignRig = (origin, a, q, point, heading, floor) => {
  const rotation = heading - facingOf(q);
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  origin.rotation.y = rotation;
  origin.position.set(
    point.x - (a.x * cos + a.z * sin),
    floor ? floorLift(a) : EYE_HEIGHT - a.y,
    point.z - (-a.x * sin + a.z * cos)
  );
};

const XRRig = ({ originRef, maxT, stopT }) => {
  const session = useXR((state) => state.session);
  const left = useXRInputSourceState('controller', 'left');
  const right = useXRInputSourceState('controller', 'right');
  const leftHand = useXRInputSourceState('hand', 'left');
  const pinching = useRef(false);
  const anchor = useRef(null);
  const handMoving = useRef(false);
  const floorSpace = useRef(false);
  const baseSpace = useRef(null);
  const previous = useRef(null);
  const along = useRef(START_T);
  const settled = useRef(0);
  const calibrated = useRef(false);
  const recenterPending = useRef(false);
  const pressedBefore = useRef(false);
  const turnLocked = useRef(false);

  useEffect(() => {
    baseSpace.current = null;
    previous.current = null;
    settled.current = 0;
    calibrated.current = false;
    pinching.current = false;
    anchor.current = null;
    handMoving.current = false;
    floorSpace.current = false;
    moveGuard.active = false;
    boundaryState.active = false;
    if (!session) return undefined;

    let alive = true;
    let space = null;
    const onReset = () => {
      recenterPending.current = true;
    };

    session
      .requestReferenceSpace('local-floor')
      .then((result) => {
        floorSpace.current = true;
        return result;
      })
      .catch(() => session.requestReferenceSpace('local'))
      .then((result) => {
        if (!alive) return;
        space = result;
        space.addEventListener('reset', onReset);
        baseSpace.current = space;
      })
      .catch(() => {});

    return () => {
      alive = false;
      if (space) space.removeEventListener('reset', onReset);
    };
  }, [session]);

  useFrame((_, delta, frame) => {
    const origin = originRef.current;
    const space = baseSpace.current;
    if (!session || !origin || !frame || !space) return;

    const pose = frame.getViewerPose(space);
    if (!pose) return;
    const a = pose.transform.position;
    const q = pose.transform.orientation;

    if (!calibrated.current) {
      settled.current += 1;
      if (settled.current < 10) return;
      alignRig(origin, a, q, pathPoint(START_T), headingAt(START_T), floorSpace.current);
      boundaryState.ax = a.x;
      boundaryState.az = a.z;
      boundaryState.active = true;
      previous.current = { x: a.x, z: a.z };
      along.current = START_T;
      calibrated.current = true;
      return;
    }

    if (floorSpace.current) origin.position.y = floorLift(a);

    const focus = focusState.request;
    if (focus) {
      focus.clock = (focus.clock || 0) + delta;
      focusState.fade = Math.min(1, focus.clock / FADE_TIME);
      if (focus.clock < FADE_TIME) return;
      alignRig(origin, a, q, pathPoint(focus.viewT), focus.heading, floorSpace.current);
      along.current = focus.viewT;
      previous.current = { x: a.x, z: a.z };
      focusState.fade = 1;
      focusState.hold = FADE_HOLD_FRAMES;
      releaseFocus();
      return;
    }
    if (focusState.hold > 0) {
      focusState.hold -= 1;
    } else if (focusState.fade > 0) {
      focusState.fade = Math.max(0, focusState.fade - delta / FADE_TIME);
    }

    const moveStick = left && left.gamepad ? left.gamepad['xr-standard-thumbstick'] : null;
    const turnStick = right && right.gamepad ? right.gamepad['xr-standard-thumbstick'] : null;

    const pressed = Boolean(turnStick && turnStick.state === 'pressed');
    if (pressed && !pressedBefore.current) recenterPending.current = true;
    pressedBefore.current = pressed;

    if (recenterPending.current) {
      recenterPending.current = false;
      const h = headWorld(origin, a);
      const t = Math.min(maxT, Math.max(MIN_T, nearestParam(h.x, h.z, along.current, maxT)));
      alignRig(origin, a, q, pathPoint(t), headingAt(t), floorSpace.current);
      boundaryState.ax = a.x;
      boundaryState.az = a.z;
      along.current = t;
      previous.current = { x: a.x, z: a.z };
      return;
    }

    if (previous.current) {
      const dx = a.x - previous.current.x;
      const dz = a.z - previous.current.z;
      const cos = Math.cos(origin.rotation.y);
      const sin = Math.sin(origin.rotation.y);
      const wx = dx * cos + dz * sin;
      const wz = -dx * sin + dz * cos;
      if (Math.hypot(wx, wz) < 0.5) {
        const tangent = tangentAt(along.current);
        const forwardMove = wx * tangent.x + wz * tangent.z;
        origin.position.x += (PHYSICAL_GAIN - 1) * forwardMove * tangent.x;
        origin.position.z += (PHYSICAL_GAIN - 1) * forwardMove * tangent.z;
      }
    }
    previous.current = { x: a.x, z: a.z };

    if (turnStick) {
      const x = turnStick.xAxis || 0;
      if (Math.abs(x) < 0.3) turnLocked.current = false;
      if (Math.abs(x) > 0.7 && !turnLocked.current) {
        turnLocked.current = true;
        const h = headWorld(origin, a);
        origin.rotation.y += x > 0 ? -SNAP_ANGLE : SNAP_ANGLE;
        const cos = Math.cos(origin.rotation.y);
        const sin = Math.sin(origin.rotation.y);
        origin.position.x = h.x - (a.x * cos + a.z * sin);
        origin.position.z = h.z - (-a.x * sin + a.z * cos);
      }
    }

    const hand = leftHand && leftHand.inputSource ? leftHand.inputSource.hand : null;
    let pinchNow = false;
    let mid = null;
    if (hand && frame.getJointPose) {
      const thumb = hand.get('thumb-tip');
      const index = hand.get('index-finger-tip');
      const thumbPose = thumb ? frame.getJointPose(thumb, space) : null;
      const indexPose = index ? frame.getJointPose(index, space) : null;
      if (thumbPose && indexPose) {
        const tp = thumbPose.transform.position;
        const ip = indexPose.transform.position;
        const gap = Math.hypot(tp.x - ip.x, tp.y - ip.y, tp.z - ip.z);
        pinchNow = pinching.current ? gap < PINCH_OFF : gap < PINCH_ON;
        mid = { x: (tp.x + ip.x) / 2, z: (tp.z + ip.z) / 2 };
      }
    }
    if (pinchNow && mid && !pinching.current) anchor.current = mid;
    if (!pinchNow) anchor.current = null;
    pinching.current = pinchNow;

    let handX = 0;
    let handY = 0;
    let handActive = false;
    if (pinchNow && mid && anchor.current) {
      const dx = mid.x - anchor.current.x;
      const dz = mid.z - anchor.current.z;
      if (Math.hypot(dx, dz) > HAND_DEADZONE) {
        const facing = facingOf(q);
        const forward = dx * -Math.sin(facing) + dz * -Math.cos(facing);
        const side = dx * Math.cos(facing) + dz * -Math.sin(facing);
        handActive = true;
        handY = -Math.max(-1, Math.min(1, forward / HAND_RANGE));
        handX = Math.max(-1, Math.min(1, side / HAND_RANGE));
      }
    }

    if (handActive !== handMoving.current) {
      handMoving.current = handActive;
      moveGuard.active = handActive;
      if (!handActive) moveGuard.releasedAt = performance.now();
    }

    let axisX = moveStick ? moveStick.xAxis || 0 : 0;
    let axisY = moveStick ? moveStick.yAxis || 0 : 0;
    if (handActive) {
      axisX = handX;
      axisY = handY;
    }

    if (Math.abs(axisX) > 0.15 || Math.abs(axisY) > 0.15) {
      const heading = facingOf(q) + origin.rotation.y;
      const forwardX = -Math.sin(heading);
      const forwardZ = -Math.cos(heading);
      const step = MOVE_SPEED * delta;
      origin.position.x += (forwardX * -axisY + -forwardZ * axisX) * step;
      origin.position.z += (forwardZ * -axisY + forwardX * axisX) * step;
    }

    const turn = Math.cos(origin.rotation.y);
    const sine = Math.sin(origin.rotation.y);
    boundaryState.cx = origin.position.x + boundaryState.ax * turn + boundaryState.az * sine;
    boundaryState.cz = origin.position.z - boundaryState.ax * sine + boundaryState.az * turn;
    const wasOutside = boundaryState.distance > BOUNDARY_RADIUS;
    boundaryState.distance = Math.hypot(a.x - boundaryState.ax, a.z - boundaryState.az);
    if (boundaryState.distance > BOUNDARY_RADIUS && !wasOutside) {
      [left, right].forEach((source) => {
        try {
          const actuator = source && source.inputSource && source.inputSource.gamepad
            ? source.inputSource.gamepad.hapticActuators && source.inputSource.gamepad.hapticActuators[0]
            : null;
          if (actuator && actuator.pulse) actuator.pulse(0.5, 150);
        } catch (error) {
        }
      });
    }

    const h = headWorld(origin, a);
    const t = nearestParam(h.x, h.z, along.current, maxT);
    along.current = t;
    const tangent = tangentAt(t);
    const lateral = lateralOffset(h.x, h.z, t);
    const limit = HALF_WIDTH - WALL_CLEARANCE;

    if (Math.abs(lateral) > limit) {
      const excess = lateral - Math.sign(lateral) * limit;
      origin.position.x -= excess * tangent.z;
      origin.position.z += excess * tangent.x;
    }

    const clamped = Math.min(stopT, Math.max(XR_MIN_T, t));
    if (clamped !== t) {
      const push = (clamped - t) / Math.abs(tangent.z);
      origin.position.x += tangent.x * push;
      origin.position.z += tangent.z * push;
    }
  });

  return null;
};

const AutoClose = ({ t, maxT, onLeave }) => {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const head = useMemo(() => new Vector3(), []);
  const fired = useRef(false);
  const armed = useRef(false);
  const frames = useRef(0);

  useFrame(() => {
    frames.current += 1;
    if (fired.current || frames.current % 6 !== 0) return;
    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    cam.getWorldPosition(head);
    const current = nearestParam(head.x, head.z, t, maxT);
    const inside = current <= t + CLOSE_AHEAD && current >= t - CLOSE_BEHIND;

    if (inside) {
      armed.current = true;
      return;
    }
    if (armed.current || Math.abs(current - t) > CLOSE_FAR) {
      fired.current = true;
      onLeave();
    }
  });

  return null;
};

const VRScene = ({ items, onExit }) => {
  const originRef = useRef();
  const session = useXR((state) => state.session);
  const glow = useGlowTexture();
  const [active, setActive] = useState(null);
  const [closing, setClosing] = useState(false);
  const [popupMode, setPopupMode] = useState('click');
  const [introOpen, setIntroOpen] = useState(true);
  const [introKey, setIntroKey] = useState(0);
  const [introSpot, setIntroSpot] = useState(null);
  const [introFromInfo, setIntroFromInfo] = useState(false);
  const sceneGl = useThree((state) => state.gl);
  const sceneCamera = useThree((state) => state.camera);
  const [reach, setReach] = useState(START_T + LOOKAHEAD);
  const reachRef = useRef(START_T + LOOKAHEAD);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const probe = useMemo(() => new Vector3(), []);

  useFrame(() => {
    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    cam.getWorldPosition(probe);
    const ahead = Math.ceil((-probe.z + LOOKAHEAD) / 3) * 3;
    if (ahead > reachRef.current) {
      reachRef.current = ahead;
      setReach(ahead);
    }
  });

  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root) return undefined;
    root.style.scrollBehavior = 'auto';
    root.scrollTop = 0;
    return () => {
      root.style.scrollBehavior = '';
    };
  }, []);

  useEffect(() => {
    setIntroSpot(null);
    setIntroFromInfo(false);
    setIntroKey((value) => value + 1);
    setIntroOpen(true);
  }, [session]);

  useEffect(() => {
    if (!items.length) return undefined;
    return preloadProjects(items);
  }, [items]);

  useEffect(() => {
    preloadClick();
    enterVRMusic();
    return () => {
      leaveVRMusic();
      focusState.request = null;
      focusState.fade = 0;
      focusState.hold = 0;
    };
  }, []);

  const reopenIntro = () => {
    const cam = sceneGl.xr.isPresenting ? sceneGl.xr.getCamera() : sceneCamera;
    const position = new Vector3();
    const direction = new Vector3();
    cam.getWorldPosition(position);
    cam.getWorldDirection(direction);
    direction.y = 0;
    if (direction.lengthSq() < 0.0001) direction.set(0, 0, -1);
    direction.normalize();
    setIntroSpot([position.x + direction.x * INTRO_DISTANCE, INTRO_HEIGHT, position.z + direction.z * INTRO_DISTANCE]);
    setIntroFromInfo(true);
    setIntroKey((value) => value + 1);
    setIntroOpen(true);
  };

  useLayoutEffect(() => {
    const origin = originRef.current;
    if (!origin) return;
    if (session) {
      const p = pathPoint(START_T);
      origin.position.set(p.x, EYE_HEIGHT, p.z);
      origin.rotation.set(0, headingAt(START_T), 0);
    } else {
      origin.position.set(0, 0, 0);
      origin.rotation.set(0, 0, 0);
    }
  }, [session]);

  const pairs = Math.max(1, Math.ceil(items.length / 2));
  const endT = FIRST_T + (pairs - 1) * SPACING_T + BAY_AFTER + END_MARGIN;

  const endPoint = pathPoint(endT - 0.04);
  const startSpot = pathPoint(START_T + INTRO_DISTANCE);

  const popup = useMemo(() => {
    if (active === null || !items[active]) return null;
    const side = itemSide(active);
    const spot =
      popupMode === 'focus'
        ? offsetPoint(itemT(active) + CARD_AHEAD, side * CARD_LATERAL)
        : offsetPoint(itemT(active) + 1.1, side * (HALF_WIDTH - POPUP_OUT));
    return { item: items[active], position: [spot.x, POPUP_HEIGHT, spot.z] };
  }, [active, items, popupMode]);

  const focusOn = (index) => {
    const side = itemSide(index);
    const t = itemT(index);
    const viewT = t + VIEW_AHEAD;
    const viewer = pathPoint(viewT);
    const frame = offsetPoint(t, side * (HALF_WIDTH - WALL_INSET));
    const card = offsetPoint(t + CARD_AHEAD, side * CARD_LATERAL);
    const toFrame = Math.atan2(-(frame.x - viewer.x), -(frame.z - viewer.z));
    const toCard = Math.atan2(-(card.x - viewer.x), -(card.z - viewer.z));
    const heading = toFrame + wrapAngle(toCard - toFrame) / 2;
    const distance = Math.hypot(card.x - viewer.x, card.z - viewer.z);
    const lookY = (FRAME_CENTER_Y + POPUP_HEIGHT) / 2;
    const alreadyOpen = active === index && !closing && popupMode === 'focus';

    if (!alreadyOpen) {
      setActive(null);
      setClosing(false);
    }

    focusState.request = {
      viewT,
      heading,
      pitch: Math.atan2(lookY - EYE_HEIGHT, distance),
      onArrive: () => {
        if (alreadyOpen) return;
        setPopupMode('focus');
        setClosing(false);
        setActive(index);
      },
    };
  };

  const chandeliers = useMemo(
    () =>
      Array.from(
        { length: Math.max(1, Math.floor((endT - FIRST_T) / CHANDELIER_GAP) + 1) },
        (_, k) => FIRST_T + 1 + k * CHANDELIER_GAP
      ).filter((t) => t < endT - 2),
    [endT]
  );

  return (
    <>
      <color attach="background" args={[COLORS.beige]} />
      <fog attach="fog" args={[COLORS.beige, 14, 46]} />

      <group ref={originRef}>
        <XROrigin />
      </group>
      <DesktopRig minT={MIN_T} maxT={endT - 3} />
      <XRRig originRef={originRef} maxT={endT} stopT={endT - END_STOP} />
      <Boundary />

      <Hall length={endT} />
      <EndPiece position={[endPoint.x, 0, endPoint.z]} rotation={[0, headingAt(endT), 0]} />
      <CeilingRoses ts={chandeliers} />
      <Chandeliers ts={chandeliers} />
      <Dust endT={endT} glow={glow} />

      {items.map((item, index) => (
        <VRItem
          key={item.gallery_id}
          item={item}
          index={index}
          glow={glow}
          isLast={Math.floor(index / 2) === pairs - 1}
          loadPhoto={itemT(index) <= reach}
          onSelect={(picked) => {
            if (active === picked) {
              setClosing(true);
            } else {
              setClosing(false);
              setPopupMode('click');
              setActive(picked);
            }
          }}
          onFocus={focusOn}
        />
      ))}

      {introOpen && (
        <VRIntro
          key={introKey}
          fromInfo={introFromInfo}
          position={introSpot || [startSpot.x, INTRO_HEIGHT, startSpot.z]}
          onDone={() => setIntroOpen(false)}
        />
      )}
      <InfoButton
        onOpen={() => {
          if (!introOpen) reopenIntro();
        }}
      />
      <CloseButton
        onClose={() => {
          if (onExit) onExit();
        }}
      />
      <FocusFade />

      {popup && (
        <ProjectPopup
          key={popup.item.gallery_id}
          item={popup.item}
          position={popup.position}
          closing={closing}
          onClose={() => setClosing(true)}
          onExited={() => {
            setActive(null);
            setClosing(false);
          }}
        />
      )}
      {popup && !closing && <AutoClose t={itemT(active)} maxT={endT} onLeave={() => setClosing(true)} />}
    </>
  );
};

export default VRScene;