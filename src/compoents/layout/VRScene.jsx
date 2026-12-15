import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, useLoader } from '@react-three/fiber';
import { XROrigin, useXR, useXRInputSourceState } from '@react-three/xr';
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  VideoTexture,
} from 'three';
import useFramedTexture from './useFramedTexture';
import { getFrame } from './galleryLayout';
import VRText from './VRText';
import ProjectPopup from './VRProjectPopup';
import EndPiece from './VREndPiece';
import VRIntro from './VRIntro';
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
import chandelierVideo from '../../assets/imgs/Chandelier.webm';

const FRAME_HEIGHT = 2;
const FRAME_MAX_WIDTH = 2;
const TEXT_GAP = 0.35;
const TEXT_WIDTH = 2.0;
const WALL_INSET = 0.06;
const PILASTER_INSET = 0.1;

const BAY_BEFORE = FRAME_MAX_WIDTH / 2 + 0.9;
const BAY_AFTER = FRAME_MAX_WIDTH / 2 + TEXT_GAP + TEXT_WIDTH + 0.9;
const SPACING_T = BAY_BEFORE + BAY_AFTER;
const FIRST_T = 4.2;
const START_T = 0.8;
const MIN_T = 0.3;
const END_MARGIN = 0.6;
const PHYSICAL_GAIN = 5;
const EYE_HEIGHT = 1.6;

const MOVE_SPEED = 2.2;
const SNAP_ANGLE = Math.PI / 6;
const WALL_CLEARANCE = 0.45;
const HOLD_ACCEL = 7;
const PINCH_ON = 0.022;
const PINCH_OFF = 0.04;
const CLICK_COOLDOWN = 350;
const INTRO_DISTANCE = 2;
const INTRO_HEIGHT = 1.5;

const moveGuard = { active: false, releasedAt: 0 };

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
const POPUP_OUT = 2;
const POPUP_HEIGHT = 2;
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
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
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

const useVideoTexture = (url) => {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const video = document.createElement('video');
    video.src = url;
    video.crossOrigin = 'anonymous';
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    const texture = new VideoTexture(video);
    texture.colorSpace = SRGBColorSpace;

    const onReady = () => {
      setResult({ texture, aspect: video.videoWidth / video.videoHeight });
      video.play().catch(() => {});
    };

    video.addEventListener('loadeddata', onReady, { once: true });
    video.load();

    return () => {
      video.removeEventListener('loadeddata', onReady);
      video.pause();
      video.removeAttribute('src');
      video.load();
      texture.dispose();
    };
  }, [url]);

  return result;
};

const keyBlack = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    `#include <map_fragment>
    float keyed = smoothstep(0.1, 0.45, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
    diffuseColor.a *= keyed;`
  );
};

const Chandeliers = ({ ts }) => {
  const video = useVideoTexture(chandelierVideo);

  if (!video) return null;

  const height = CHANDELIER_HEIGHT;
  const width = height * video.aspect;
  const y = HALL_HEIGHT - height / 2 - 0.08;

  return ts.map((t) => {
    const p = pathPoint(t);
    return (
      <Billboard key={t} position={[p.x, y, p.z]}>
        <mesh>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial
            map={video.texture}
            transparent
            depthWrite={false}
            toneMapped={false}
            onBeforeCompile={keyBlack}
          />
        </mesh>
      </Billboard>
    );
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
    <points ref={ref} frustumCulled={false}>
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

const VRItem = ({ item, index, glow, isLast, loadPhoto, onSelect }) => {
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

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    []
  );

  const hitProps = {
    onClick: (event) => {
      if (event.delta > 8) return;
      if (moveGuard.active || performance.now() - moveGuard.releasedAt < CLICK_COOLDOWN) return;
      event.stopPropagation();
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
        <mesh position={[0, frameY, -0.02]}>
          <planeGeometry args={[width + 1.6, height + 1.6]} />
          <meshBasicMaterial
            map={glow}
            color={COLORS.glow}
            transparent
            opacity={hover ? 0.95 : 0.6}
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

        <mesh position={[0, 0.015, 1.5]} rotation={[-Math.PI / 2, 0, 0]}>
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
          />
        )}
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
  const held = useRef({ fwd: false, back: false, mouse: false });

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

    let holdTimer = null;

    const onDown = (e) => {
      dragging = true;
      if (e.button !== 0) return;
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        held.current.mouse = true;
      }, 180);
    };

    const onUp = () => {
      dragging = false;
      window.clearTimeout(holdTimer);
      held.current.mouse = false;
    };

    const onMove = (e) => {
      if (!dragging) return;
      look.current.yaw -= e.movementX * 0.004;
      look.current.pitch = Math.max(-0.8, Math.min(0.8, look.current.pitch - e.movementY * 0.004));
    };

    const onWheel = (e) => {
      e.preventDefault();
      walk(e.deltaY * 0.012);
    };

    const onKey = (e) => {
      const dir = keyDir(e.key);
      if (!dir) return;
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
      window.clearTimeout(holdTimer);
      held.current.fwd = false;
      held.current.back = false;
      held.current.mouse = false;
    };
  }, [session, domElement, minT, maxT]);

  useFrame(() => {
    if (session) return;
    const dir = (held.current.fwd || held.current.mouse ? 1 : 0) - (held.current.back ? 1 : 0);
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

const alignRig = (origin, a, q, point, heading) => {
  const rotation = heading - facingOf(q);
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  origin.rotation.y = rotation;
  origin.position.set(
    point.x - (a.x * cos + a.z * sin),
    EYE_HEIGHT - a.y,
    point.z - (-a.x * sin + a.z * cos)
  );
};

const XRRig = ({ originRef, maxT }) => {
  const session = useXR((state) => state.session);
  const left = useXRInputSourceState('controller', 'left');
  const right = useXRInputSourceState('controller', 'right');
  const leftHand = useXRInputSourceState('hand', 'left');
  const holding = useRef(false);
  const pinching = useRef(false);
  const speed = useRef(0);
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
    holding.current = false;
    pinching.current = false;
    speed.current = 0;
    moveGuard.active = false;
    if (!session) return undefined;

    let alive = true;
    let space = null;
    const onReset = () => {
      recenterPending.current = true;
    };

    session
      .requestReferenceSpace('local')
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
      alignRig(origin, a, q, pathPoint(START_T), headingAt(START_T));
      previous.current = { x: a.x, z: a.z };
      along.current = START_T;
      calibrated.current = true;
      return;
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
      alignRig(origin, a, q, pathPoint(t), headingAt(t));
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

    const gripPressed = (source) => {
      const grip = source && source.gamepad ? source.gamepad['xr-standard-squeeze'] : null;
      return Boolean(grip && grip.state === 'pressed');
    };

    const hand = leftHand && leftHand.inputSource ? leftHand.inputSource.hand : null;
    let pinchNow = false;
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
      }
    }
    pinching.current = pinchNow;

    const holdNow = gripPressed(left) || gripPressed(right) || pinchNow;
    if (holdNow !== holding.current) {
      holding.current = holdNow;
      moveGuard.active = holdNow;
      if (!holdNow) moveGuard.releasedAt = performance.now();
    }

    const goal = holdNow ? MOVE_SPEED : 0;
    speed.current += (goal - speed.current) * Math.min(1, delta * HOLD_ACCEL);
    if (!holdNow && speed.current < 0.02) speed.current = 0;

    if (speed.current > 0) {
      const heading = facingOf(q) + origin.rotation.y;
      const step = speed.current * delta;
      origin.position.x += -Math.sin(heading) * step;
      origin.position.z += -Math.cos(heading) * step;
    }

    if (moveStick) {
      const x = moveStick.xAxis || 0;
      const y = moveStick.yAxis || 0;
      if (Math.abs(x) > 0.15 || Math.abs(y) > 0.15) {
        const heading = facingOf(q) + origin.rotation.y;
        const forwardX = -Math.sin(heading);
        const forwardZ = -Math.cos(heading);
        const step = MOVE_SPEED * delta;
        origin.position.x += (forwardX * -y + -forwardZ * x) * step;
        origin.position.z += (forwardZ * -y + forwardX * x) * step;
      }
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

    const clamped = Math.min(maxT, Math.max(MIN_T, t));
    if (clamped !== t) {
      const push = (clamped - t) / Math.abs(tangent.z);
      origin.position.x += tangent.x * push;
      origin.position.z += tangent.z * push;
    }
  });

  return null;
};

const VRScene = ({ items }) => {
  const originRef = useRef();
  const session = useXR((state) => state.session);
  const glow = useGlowTexture();
  const [active, setActive] = useState(null);
  const [introDone, setIntroDone] = useState(false);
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
    setIntroDone(false);
  }, [session]);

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
  const introSpot = pathPoint(START_T + INTRO_DISTANCE);

  const popup = useMemo(() => {
    if (active === null || !items[active]) return null;
    const side = itemSide(active);
    const spot = offsetPoint(itemT(active) + 1.1, side * (HALF_WIDTH - POPUP_OUT));
    return { item: items[active], position: [spot.x, POPUP_HEIGHT, spot.z] };
  }, [active, items]);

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
      <XRRig originRef={originRef} maxT={endT} />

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
          onSelect={(picked) => setActive((current) => (current === picked ? null : picked))}
        />
      ))}

      {!introDone && (
        <VRIntro
          key={session ? 'xr' : 'preview'}
          position={[introSpot.x, INTRO_HEIGHT, introSpot.z]}
          onDone={() => setIntroDone(true)}
        />
      )}

      {popup && <ProjectPopup key={popup.item.gallery_id} item={popup.item} position={popup.position} onClose={() => setActive(null)} />}
    </>
  );
};

export default VRScene;