import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, DoubleSide, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';

export const BOUNDARY_RADIUS = 2.5;
const SHOW_FROM = 0.5;
const WALL_FROM = 0.72;
const WALL_HEIGHT = 2.6;
const VEIL_FADE = 0.3;
const GOLD = '#f1cf84';
const GOLD_DEEP = '#c99a3c';
const BODY_FONT = '"Philosopher", serif';

export const boundaryState = { active: false, ax: 0, az: 0, cx: 0, cz: 0, distance: 0 };

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const ringTexture = () => {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const glow = ctx.createRadialGradient(c, c, 280, c, c, 440);
  glow.addColorStop(0, 'rgba(255,225,150,0)');
  glow.addColorStop(1, 'rgba(255,225,150,0.2)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c, c, 440, 0, Math.PI * 2);
  ctx.fill();

  const band = ctx.createLinearGradient(0, 0, size, size);
  band.addColorStop(0, '#fff0b8');
  band.addColorStop(0.5, GOLD_DEEP);
  band.addColorStop(1, '#fff0b8');

  ctx.lineWidth = 5;
  ctx.strokeStyle = band;
  [504, 424].forEach((r) => {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.lineWidth = 2;
  [496, 432].forEach((r) => {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const petals = 40;
  for (let i = 0; i < petals; i += 1) {
    const angle = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.moveTo(0, -440);
    ctx.quadraticCurveTo(15, -462, 0, -490);
    ctx.quadraticCurveTo(-15, -462, 0, -440);
    ctx.fill();

    ctx.rotate(Math.PI / petals);
    ctx.beginPath();
    ctx.arc(0, -466, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c9';
    ctx.fill();
    ctx.restore();
  }

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
};

const wallTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 256, 0, 0);
  gradient.addColorStop(0, 'rgba(255,214,130,0.9)');
  gradient.addColorStop(0.35, 'rgba(255,214,130,0.35)');
  gradient.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,244,204,0.55)';
  for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 0, 2, 256);
  ctx.fillStyle = 'rgba(255,244,204,0.9)';
  ctx.fillRect(0, 248, 256, 8);

  const fade = ctx.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.55, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 256, 256);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.repeat.set(10, 1);
  return map;
};

const messageTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return { canvas, map };
};

const drawMessage = (canvas, map) => {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 512);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4a2f0a';
  ctx.font = `bold 110px ${BODY_FONT}`;
  ctx.fillText('Step back', 512, 200);
  ctx.font = `50px ${BODY_FONT}`;
  ctx.fillText('into the golden circle', 512, 290);

  ctx.strokeStyle = '#8a5d16';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(312, 340);
  ctx.lineTo(712, 340);
  ctx.stroke();
  ctx.fillStyle = '#8a5d16';
  ctx.save();
  ctx.translate(512, 340);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-9, -9, 18, 18);
  ctx.restore();
  map.needsUpdate = true;
};

const Boundary = () => {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const floor = useRef();
  const floorMaterial = useRef();
  const wall = useRef();
  const wallMaterial = useRef();
  const hud = useRef();
  const veil = useRef();
  const veilMaterial = useRef();
  const text = useRef();
  const textMaterial = useRef();
  const head = useMemo(() => new Vector3(), []);
  const rotation = useMemo(() => new Quaternion(), []);

  const ring = useMemo(ringTexture, []);
  const wallMap = useMemo(wallTexture, []);
  const message = useMemo(messageTexture, []);

  useEffect(() => {
    let alive = true;
    Promise.all([document.fonts.load(`bold 110px ${BODY_FONT}`), document.fonts.load(`50px ${BODY_FONT}`)])
      .catch(() => {})
      .then(() => {
        if (alive) drawMessage(message.canvas, message.map);
      });
    return () => {
      alive = false;
      ring.dispose();
      wallMap.dispose();
      message.map.dispose();
    };
  }, [ring, wallMap, message]);

  useFrame(() => {
    const inXR = gl.xr.isPresenting && boundaryState.active;
    const d = inXR ? boundaryState.distance / BOUNDARY_RADIUS : 0;

    const ringAmount = inXR ? smooth(SHOW_FROM, 0.85, d) : 0;
    const wallAmount = inXR ? smooth(WALL_FROM, 1, d) : 0;
    const veilAmount = inXR ? smooth(1, 1 + VEIL_FADE / BOUNDARY_RADIUS, d) : 0;

    if (floor.current && floorMaterial.current) {
      floor.current.visible = ringAmount > 0.01;
      floor.current.position.set(boundaryState.cx, 0.02, boundaryState.cz);
      floorMaterial.current.opacity = ringAmount * 0.95;
    }

    if (wall.current && wallMaterial.current) {
      wall.current.visible = wallAmount > 0.01;
      wall.current.position.set(boundaryState.cx, WALL_HEIGHT / 2, boundaryState.cz);
      wallMaterial.current.opacity = wallAmount * 0.85;
    }

    if (hud.current) {
      hud.current.visible = veilAmount > 0.01;
      if (hud.current.visible) {
        const cam = gl.xr.getCamera();
        cam.getWorldPosition(head);
        cam.getWorldQuaternion(rotation);
        hud.current.position.copy(head);
        hud.current.quaternion.copy(rotation);
        if (veilMaterial.current) veilMaterial.current.opacity = veilAmount * 0.94;
        if (textMaterial.current) textMaterial.current.opacity = smooth(0.35, 0.85, veilAmount);
      }
    }
  });

  return (
    <>
      <mesh ref={floor} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5} visible={false} raycast={() => null}>
        <planeGeometry args={[BOUNDARY_RADIUS * 2.08, BOUNDARY_RADIUS * 2.08]} />
        <meshBasicMaterial
          ref={floorMaterial}
          map={ring}
          transparent
          opacity={0}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={wall} renderOrder={6} visible={false} raycast={() => null}>
        <cylinderGeometry args={[BOUNDARY_RADIUS, BOUNDARY_RADIUS, WALL_HEIGHT, 72, 1, true]} />
        <meshBasicMaterial
          ref={wallMaterial}
          map={wallMap}
          transparent
          opacity={0}
          side={DoubleSide}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <group ref={hud} visible={false}>
        <mesh ref={veil} position={[0, 0, -0.45]} renderOrder={2000} raycast={() => null}>
          <planeGeometry args={[3, 3]} />
          <meshBasicMaterial
            ref={veilMaterial}
            color="#f3d795"
            transparent
            opacity={0}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={text} position={[0, 0, -0.8]} renderOrder={2001} raycast={() => null}>
          <planeGeometry args={[0.8, 0.4]} />
          <meshBasicMaterial
            ref={textMaterial}
            map={message.map}
            transparent
            opacity={0}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </>
  );
};

export default Boundary;
