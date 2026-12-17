import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import { CanvasTexture, Mesh, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { playClick, playHover } from './vrSound';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOutCubic = (p) => 1 - (1 - p) ** 3;
const easeInOut = (p) => p * p * (3 - 2 * p);
const easeOutBack = (p) => 1 + 2.5 * (p - 1) ** 3 + 1.5 * (p - 1) ** 2;

const scratchPosition = new Vector3();
const scratchRotation = new Quaternion();
const scratchOffset = new Vector3();

const INFO_MARGIN_PX = 14;
const XR_CORNERS = {
  'bottom-left': { x: -0.86, y: -0.84 },
  'top-right': { x: 0.84, y: 0.86 },
};
const INFO_SIZE_PX = 52;
const INFO_BASE = 0.085;
const infoScale = { value: 1 };

const infoAnchor = (camera, gl, out, corner = 'bottom-left') => {
  camera.getWorldPosition(scratchPosition);
  camera.getWorldQuaternion(scratchRotation);
  const m = camera.projectionMatrix.elements;
  const flip = corner === 'top-right' ? -1 : 1;
  let ndcX;
  let ndcY;

  if (gl.xr.isPresenting) {
    ndcX = XR_CORNERS[corner].x;
    ndcY = XR_CORNERS[corner].y;
    if (corner === 'bottom-left') infoScale.value = 1;
  } else {
    const width = gl.domElement.clientWidth || 1;
    const height = gl.domElement.clientHeight || 1;
    ndcX = (-1 + (2 * (INFO_MARGIN_PX + INFO_SIZE_PX / 2)) / width) * flip;
    ndcY = (-1 + (2 * (INFO_MARGIN_PX + INFO_SIZE_PX / 2)) / height) * flip;
    if (corner === 'bottom-left') infoScale.value = ((INFO_SIZE_PX * 2) / (m[5] * height)) / INFO_BASE;
  }

  scratchOffset.set((ndcX + m[8]) / m[0], (ndcY + m[9]) / m[5], -1);
  scratchOffset.applyQuaternion(scratchRotation);
  return out.copy(scratchPosition).add(scratchOffset);
};

function panelRaycast(raycaster, intersects) {
  const before = intersects.length;
  Mesh.prototype.raycast.call(this, raycaster, intersects);
  for (let i = before; i < intersects.length; i += 1) intersects[i].distance = 0.0002;
}

function panelButtonRaycast(raycaster, intersects) {
  const before = intersects.length;
  Mesh.prototype.raycast.call(this, raycaster, intersects);
  for (let i = before; i < intersects.length; i += 1) intersects[i].distance = 0.00015;
}

const CANVAS_W = 1400;
const CANVAS_H = 820;
const PANEL_W = 2.4;
const PANEL_H = (PANEL_W * CANVAS_H) / CANVAS_W;
const SCALE = PANEL_W / CANVAS_W;
const FONT = '"Philosopher", serif';

const PANEL_FILL = 'rgba(20,20,20,0.5)';
const PANEL_BORDER = 'rgba(255,255,255,0.75)';
const INK = '#ffffff';
const INK_SOFT = 'rgba(255,255,255,0.78)';

const BUTTON = { x: CANVAS_W / 2, y: 720, w: 300, h: 84 };

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const wrap = (ctx, text, maxWidth) => {
  const lines = [];
  let line = '';
  text.split(/\s+/).forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  return lines;
};

const paragraph = (ctx, text, cx, y, maxWidth, step) => {
  wrap(ctx, text, maxWidth).forEach((line, i) => ctx.fillText(line, cx, y + i * step));
};

const strokeStyle = (ctx, width = 5) => {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
};

const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const drawPaths = (ctx, cx, cy, center, scale, paths) => {
  ctx.save();
  ctx.translate(cx - center[0] * scale, cy - center[1] * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  paths.forEach((item) => {
    const path = new Path2D(item.d);
    ctx.globalAlpha = item.alpha === undefined ? 1 : item.alpha;
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = item.width || 5;
    if (item.fill) ctx.fill(path);
    else ctx.stroke(path);
  });
  ctx.restore();
};

const CONTROLLER_PATHS = [
  { d: 'M58 126A58 58 0 1 1 142 126' },
  { d: 'M71 122A46 46 0 1 1 129 122', alpha: 0.65 },
  {
    d: 'M40 152C40 130 68 120 100 120C132 120 160 130 160 152C160 168 148 178 132 186C136 210 134 238 124 256Q100 270 76 256C66 238 64 210 68 186C52 178 40 168 40 152Z',
  },
  { d: circle(100, 150, 15) },
  { d: circle(100, 150, 6) },
  { d: circle(136, 154, 5.5) },
  { d: circle(126, 174, 5.5) },
  { d: circle(64, 170, 4) },
  { d: circle(100, 150, 27), alpha: 0.6, width: 3 },
  { d: circle(100, 150, 40), alpha: 0.3, width: 3 },
];

const HAND_PATHS = [
  { d: 'M92 140L92 52A13 13 0 0 1 118 52L118 140' },
  { d: 'M118 140L118 66A12 12 0 0 1 142 66L142 146' },
  { d: 'M142 150L142 92A11 11 0 0 1 164 92L164 168' },
  { d: 'M164 168C166 200 152 226 136 248' },
  { d: 'M84 248C70 228 62 208 60 190' },
  { d: 'M92 140C92 112 78 100 62 100C44 100 34 116 38 134' },
  { d: 'M60 190C42 176 32 154 38 134' },
  { d: 'M92 140C90 160 78 172 62 184' },
  { d: circle(38, 134, 6), fill: true },
  { d: circle(38, 134, 20), alpha: 0.6, width: 3 },
  { d: circle(38, 134, 34), alpha: 0.3, width: 3 },
];

const drawController = (ctx, cx, cy) => drawPaths(ctx, cx, cy, [100, 165], 0.98, CONTROLLER_PATHS);

const drawPinch = (ctx, cx, cy) => drawPaths(ctx, cx, cy, [86, 143], 1.2, HAND_PATHS);

const drawFrame = (ctx, cx, cy) => {
  ctx.save();
  ctx.translate(cx, cy);
  strokeStyle(ctx, 4);
  roundRect(ctx, -90, -80, 180, 140, 6);
  ctx.stroke();
  roundRect(ctx, -70, -60, 140, 100, 3);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-60, 22);
  ctx.lineTo(-24, -14);
  ctx.lineTo(0, 8);
  ctx.lineTo(26, -26);
  ctx.lineTo(60, 22);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([1, 12]);
  strokeStyle(ctx, 4);
  ctx.beginPath();
  ctx.moveTo(70, 150);
  ctx.lineTo(34, 40);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(32, 32, 6, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  [18, 32].forEach((r, i) => {
    ctx.save();
    ctx.globalAlpha = 0.6 - i * 0.3;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(32, 32, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
};

const draw = (ctx, step, hover) => {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';

  roundRect(ctx, 14, 14, CANVAS_W - 28, CANVAS_H - 28, 46);
  ctx.fillStyle = PANEL_FILL;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PANEL_BORDER;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = `bold 62px ${FONT}`;

  if (step === 0) {
    ctx.fillText('Moving through the gallery', CANVAS_W / 2, 118);

    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2, 170);
    ctx.lineTo(CANVAS_W / 2, 610);
    ctx.stroke();

    const columns = [
      {
        x: CANVAS_W * 0.27,
        icon: drawController,
        title: 'Controller',
        body: 'Push the left thumbstick toward where you want to go. Use the right thumbstick to turn.',
      },
      {
        x: CANVAS_W * 0.73,
        icon: drawPinch,
        title: 'Hands',
        body: 'Pinch your left thumb and index finger, then move your hand toward where you want to go.',
      },
    ];

    columns.forEach((col) => {
      col.icon(ctx, col.x, 285);
      ctx.fillStyle = INK;
      ctx.font = `bold 42px ${FONT}`;
      ctx.fillText(col.title, col.x, 462);
      ctx.fillStyle = INK_SOFT;
      ctx.font = `33px ${FONT}`;
      paragraph(ctx, col.body, col.x, 516, 520, 44);
    });

    ctx.fillStyle = INK_SOFT;
    ctx.font = `30px ${FONT}`;
    ctx.fillText('You move through the gallery while you stay in place. Real walking works too.', CANVAS_W / 2, 648);
  } else {
    ctx.fillText('Exploring the works', CANVAS_W / 2, 118);
    drawFrame(ctx, CANVAS_W / 2, 320);
    ctx.fillStyle = INK;
    ctx.font = `bold 42px ${FONT}`;
    ctx.fillText('Select a frame', CANVAS_W / 2, 510);
    ctx.fillStyle = INK_SOFT;
    ctx.font = `33px ${FONT}`;
    paragraph(
      ctx,
      'Point at a frame or its title and click with the trigger, or pinch with your right hand, to read more about the work.',
      CANVAS_W / 2,
      562,
      900,
      44
    );
  }

  roundRect(ctx, BUTTON.x - BUTTON.w / 2, BUTTON.y - BUTTON.h / 2, BUTTON.w, BUTTON.h, 42);
  ctx.fillStyle = hover ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold 38px ${FONT}`;
  ctx.fillText(step === 0 ? 'Next' : 'Start', BUTTON.x, BUTTON.y + 13);
};

const VRIntro = ({ position, onDone, fromInfo = false }) => {
  const [step, setStep] = useState(0);
  const [hover, setHover] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const outer = useRef();
  const panel = useRef();
  const opacity = useRef(0);
  const progress = useRef(0);
  const entering = useRef(fromInfo);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new Vector3(), []);
  const home = useMemo(() => new Vector3(position[0], position[1], position[2]), []);
  const icon = useMemo(() => new Vector3(), []);

  const { canvas, texture } = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = CANVAS_W;
    element.height = CANVAS_H;
    const map = new CanvasTexture(element);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return { canvas: element, texture: map };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    let alive = true;
    Promise.all([document.fonts.load(`34px ${FONT}`), document.fonts.load(`bold 34px ${FONT}`)])
      .catch(() => {})
      .then(() => {
        if (alive) setFontsReady(true);
      });
    return () => {
      alive = false;
      document.body.style.cursor = '';
    };
  }, []);

  useEffect(() => {
    if (!fontsReady) return;
    draw(canvas.getContext('2d'), step, hover);
    texture.needsUpdate = true;
  }, [fontsReady, step, hover, canvas, texture]);

  useFrame((_, delta) => {
    const holder = outer.current;
    if (!holder) return;

    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    infoAnchor(cam, gl, icon);

    if (leaving) {
      progress.current = Math.min(1, progress.current + delta / 0.8);
      const t = progress.current;
      const e = easeInOut(t);
      holder.position.lerpVectors(home, icon, e);
      holder.scale.setScalar(1 - 0.94 * e);
      if (panel.current) panel.current.opacity = 1 - clamp01((t - 0.65) / 0.35);
      if (t >= 1) {
        onDone();
        return;
      }
    } else if (entering.current) {
      progress.current = Math.min(1, progress.current + delta / 0.7);
      const t = progress.current;
      const e = easeOutCubic(t);
      holder.position.lerpVectors(icon, home, e);
      holder.scale.setScalar(0.06 + 0.94 * e);
      if (panel.current) panel.current.opacity = clamp01(t * 2.5);
      if (t >= 1) {
        entering.current = false;
        progress.current = 0;
        opacity.current = 1;
      }
    } else {
      opacity.current += (1 - opacity.current) * Math.min(1, delta * 6);
      if (panel.current) panel.current.opacity = opacity.current;
      holder.position.copy(home);
      holder.scale.setScalar(1);
    }

    cam.getWorldPosition(target);
    holder.rotation.y = Math.atan2(target.x - holder.position.x, target.z - holder.position.z);
  });

  const press = (event) => {
    event.stopPropagation();
    playClick();
    if (step === 0) setStep(1);
    else if (!leaving && !entering.current) {
      progress.current = 0;
      setLeaving(true);
    }
  };

  const stop = (event) => event.stopPropagation();

  return (
    <group ref={outer} position={position}>
      <mesh onClick={stop} onPointerDown={stop} renderOrder={900} raycast={panelRaycast}>
        <planeGeometry args={[PANEL_W, PANEL_H]} />
        <meshBasicMaterial
          ref={panel}
          map={texture}
          transparent
          opacity={0}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <mesh
        position={[(BUTTON.x - CANVAS_W / 2) * SCALE, (CANVAS_H / 2 - BUTTON.y) * SCALE, 0.02]}
        raycast={panelButtonRaycast}
        onClick={press}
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
        <planeGeometry args={[(BUTTON.w + 40) * SCALE, (BUTTON.h + 30) * SCALE]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

const drawInfo = (ctx, hover) => {
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fillStyle = hover ? 'rgba(20,20,20,0.6)' : 'rgba(20,20,20,0.38)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = hover ? INK : 'rgba(255,255,255,0.8)';
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(64, 38, 6.5, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, 58, 54, 12, 40, 6);
  ctx.fill();
};

export const InfoButton = ({ onOpen }) => {
  const group = useRef();
  const [hover, setHover] = useState(false);
  const age = useRef(0);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const rotation = useMemo(() => new Quaternion(), []);
  const anchor = useMemo(() => new Vector3(), []);

  const { canvas, texture } = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = 128;
    element.height = 128;
    const map = new CanvasTexture(element);
    map.colorSpace = SRGBColorSpace;
    return { canvas: element, texture: map };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    drawInfo(canvas.getContext('2d'), hover);
    texture.needsUpdate = true;
  }, [hover, canvas, texture]);

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    []
  );

  useFrame((_, delta) => {
    const holder = group.current;
    if (!holder) return;
    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    infoAnchor(cam, gl, anchor);
    cam.getWorldQuaternion(rotation);
    holder.position.copy(anchor);
    holder.quaternion.copy(rotation);

    age.current += delta;
    const pop = easeOutBack(clamp01(age.current / 0.45));
    const attention = age.current < 3 ? 0.12 * Math.sin(age.current * 7) * (1 - age.current / 3) : 0;
    holder.scale.setScalar(Math.max(0.01, pop * (1 + attention) * infoScale.value));
  });

  return (
    <group ref={group}>
      <mesh
        renderOrder={999}
        onClick={(event) => {
          event.stopPropagation();
          playClick();
          onOpen();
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
        <planeGeometry args={[INFO_BASE, INFO_BASE]} />
        <meshBasicMaterial map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

const CLOSE_W = 0.2;
const CLOSE_CANVAS_W = 500;
const CLOSE_CANVAS_H = 180;
const VINTAGE_RED = '#9a0004';
const VINTAGE_WINE = '#620002';
const VINTAGE_CREAM = '#fff3da';

const drawClose = (ctx, hover) => {
  const w = CLOSE_CANVAS_W;
  const h = CLOSE_CANVAS_H;
  ctx.clearRect(0, 0, w, h);
  roundRect(ctx, 8, 8, w - 16, h - 22, (h - 22) / 2);
  ctx.fillStyle = VINTAGE_RED;
  ctx.fill();
  roundRect(ctx, 8, 2, w - 16, h - 22, (h - 22) / 2);
  ctx.fillStyle = hover ? VINTAGE_WINE : VINTAGE_CREAM;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = VINTAGE_RED;
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = hover ? 'rgba(255,243,218,0.6)' : 'rgba(154,0,4,0.55)';
  roundRect(ctx, 24, 18, w - 48, h - 54, (h - 54) / 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = hover ? VINTAGE_CREAM : VINTAGE_RED;
  ctx.font = `bold 76px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Close', w / 2, (h - 22) / 2 + 4);
};

export const CloseButton = ({ onClose }) => {
  const group = useRef();
  const [hover, setHover] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const session = useXR((state) => state.session);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const rotation = useMemo(() => new Quaternion(), []);
  const anchor = useMemo(() => new Vector3(), []);

  const { canvas, texture } = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = CLOSE_CANVAS_W;
    element.height = CLOSE_CANVAS_H;
    const map = new CanvasTexture(element);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return { canvas: element, texture: map };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    let alive = true;
    document.fonts
      .load(`bold 76px ${FONT}`)
      .catch(() => {})
      .then(() => {
        if (alive) setFontsReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!fontsReady) return;
    drawClose(canvas.getContext('2d'), hover);
    texture.needsUpdate = true;
  }, [fontsReady, hover, canvas, texture]);

  useFrame(() => {
    const holder = group.current;
    if (!holder || !gl.xr.isPresenting) return;
    const cam = gl.xr.getCamera();
    infoAnchor(cam, gl, anchor, 'top-right');
    cam.getWorldQuaternion(rotation);
    holder.position.copy(anchor);
    holder.quaternion.copy(rotation);
  });

  if (!session) return null;

  return (
    <group ref={group}>
      <mesh
        renderOrder={999}
        onClick={(event) => {
          event.stopPropagation();
          playClick();
          onClose();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          playHover();
          setHover(true);
        }}
        onPointerOut={() => setHover(false)}
      >
        <planeGeometry args={[CLOSE_W, (CLOSE_W * CLOSE_CANVAS_H) / CLOSE_CANVAS_W]} />
        <meshBasicMaterial map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

export default VRIntro;