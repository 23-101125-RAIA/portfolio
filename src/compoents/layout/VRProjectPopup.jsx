import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, Mesh, SRGBColorSpace, Vector3 } from 'three';
import { getCardIfReady, loadProjectCard } from './projectInfo';
import { playClick, playHover } from './vrSound';

const CANVAS_W = 1400;
const CANVAS_H = 1050;
const PANEL_W = 2;
const PANEL_H = (PANEL_W * CANVAS_H) / CANVAS_W;
const SCALE = PANEL_W / CANVAS_W;
const CLOSE_X = CANVAS_W - 86;
const CLOSE_Y = 86;
const FONT = '"Philosopher", serif';
const DURATION = 1.15;

const INK = '#fffaf0';
const INK_SOFT = 'rgba(255,250,240,0.8)';
const CARD_FILL = 'rgba(30,92,63,0.92)';
const LINE = 'rgba(255,255,255,0.4)';

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const fit = (ctx, text, maxWidth) => {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
};

const wrap = (ctx, text, maxWidth, maxLines) => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = fit(ctx, `${kept[maxLines - 1]} …`, maxWidth);
    return kept;
  }
  return lines;
};

const draw = (ctx, data) => {
  const left = 92;
  const width = CANVAS_W - left * 2;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  roundRect(ctx, 14, 14, CANVAS_W - 28, CANVAS_H - 28, 44);
  ctx.fillStyle = CARD_FILL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = LINE;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CLOSE_X, CLOSE_Y, 34, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CLOSE_X - 12, CLOSE_Y - 12);
  ctx.lineTo(CLOSE_X + 12, CLOSE_Y + 12);
  ctx.moveTo(CLOSE_X + 12, CLOSE_Y - 12);
  ctx.lineTo(CLOSE_X - 12, CLOSE_Y + 12);
  ctx.stroke();

  let size = 66;
  ctx.fillStyle = INK;
  ctx.font = `bold ${size}px ${FONT}`;
  while (size > 38 && ctx.measureText(data.name).width > CANVAS_W - 300) {
    size -= 2;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  ctx.fillText(data.name, left, 140);

  if (data.category) {
    ctx.font = `34px ${FONT}`;
    ctx.fillStyle = INK_SOFT;
    ctx.fillText(fit(ctx, data.category, CANVAS_W - 300), left, 192);
  }

  ctx.fillStyle = LINE;
  ctx.fillRect(left, 226, width, 2);

  if (data.status === 'loading') {
    ctx.font = `42px ${FONT}`;
    ctx.fillStyle = INK_SOFT;
    ctx.textAlign = 'center';
    ctx.fillText('Loading…', CANVAS_W / 2, 560);
    ctx.textAlign = 'left';
    return;
  }

  ctx.font = `38px ${FONT}`;
  ctx.fillStyle = INK;
  wrap(ctx, data.summary || '', width, 3).forEach((line, i) => ctx.fillText(line, left, 300 + i * 54));

  if (data.status !== 'ready') {
    ctx.font = `33px ${FONT}`;
    ctx.fillStyle = INK_SOFT;
    ctx.fillText('More details for this exhibit are coming soon.', left, 540);
    return;
  }

  if (data.palette.length) {
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.fillText('Color Palette', left, 512);
    data.palette.forEach((color, i) => {
      ctx.beginPath();
      ctx.arc(left + 300 + i * 70, 500, 26, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.stroke();
    });
  }

  if (data.tools.length) {
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.fillText('Tools', left, 596);
    ctx.font = `29px ${FONT}`;
    let x = left + 140;
    data.tools.forEach((tool) => {
      const pill = ctx.measureText(tool).width + 44;
      if (x + pill > left + width) return;
      roundRect(ctx, x, 558, pill, 50, 25);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillText(tool, x + 22, 593);
      x += pill + 14;
    });
  }

  if (data.shots.length) {
    const gap = 34;
    const w = (width - gap * 2) / 3;
    const h = 290;
    data.shots.forEach((_, i) => {
      const x = left + i * (w + gap);
      const y = 660;
      ctx.save();
      roundRect(ctx, x, y, w, h, 20);
      ctx.clip();
      const thumb = data.thumbs[i];
      if (thumb) {
        ctx.drawImage(thumb, x, y, w, h);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
      roundRect(ctx, x, y, w, h, 20);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.stroke();
    });
  }
};

const TOP = 1000;

function priorityRaycast(raycaster, intersects) {
  const before = intersects.length;
  Mesh.prototype.raycast.call(this, raycaster, intersects);
  for (let i = before; i < intersects.length; i += 1) intersects[i].distance = 0.0001;
}

function closeRaycast(raycaster, intersects) {
  const before = intersects.length;
  Mesh.prototype.raycast.call(this, raycaster, intersects);
  for (let i = before; i < intersects.length; i += 1) intersects[i].distance = 0.00005;
}

const makeGlow = () => {
  const element = document.createElement('canvas');
  element.width = 256;
  element.height = 256;
  const ctx = element.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,240,200,0.9)');
  gradient.addColorStop(0.4, 'rgba(255,230,170,0.35)');
  gradient.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const map = new CanvasTexture(element);
  map.colorSpace = SRGBColorSpace;
  return map;
};

const easeOutCubic = (p) => 1 - (1 - p) ** 3;
const easeOutBack = (p) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const SPARK_COUNT = 36;

const ProjectPopup = ({ item, position, onClose, closing = false, onExited }) => {
  const [card, setCard] = useState(() => getCardIfReady(item));
  const [fontsReady, setFontsReady] = useState(false);
  const outer = useRef();
  const inner = useRef();
  const spin = useRef();
  const panel = useRef();
  const glow = useRef();
  const glowMaterial = useRef();
  const sparks = useRef();
  const sparkMaterial = useRef();
  const clock = useRef(0);
  const exited = useRef(false);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new Vector3(), []);

  const { canvas, texture } = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = CANVAS_W;
    element.height = CANVAS_H;
    const map = new CanvasTexture(element);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return { canvas: element, texture: map };
  }, []);

  const sparkData = useMemo(() => {
    const positions = new Float32Array(SPARK_COUNT * 3);
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.5 + Math.random() * 0.5;
      positions[i * 3] = Math.cos(angle) * radius * PANEL_W * 0.5;
      positions[i * 3 + 1] = Math.sin(angle) * radius * PANEL_H * 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    }
    return positions;
  }, []);

  const glowMap = useMemo(makeGlow, []);

  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => () => glowMap.dispose(), [glowMap]);

  useEffect(() => {
    if (card) return undefined;
    let alive = true;
    loadProjectCard(item)
      .then((result) => alive && setCard(result))
      .catch(() => alive && setCard({ info: { status: 'error' }, thumbs: [] }));
    return () => {
      alive = false;
    };
  }, [item, card]);

  useEffect(() => {
    let alive = true;
    Promise.all([document.fonts.load(`34px ${FONT}`), document.fonts.load(`bold 34px ${FONT}`)])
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
    const info = card ? card.info : { status: 'loading' };
    const name = (info.name || item.title || '').replace(/^\s*\d+\s*\/\s*/, '');
    draw(canvas.getContext('2d'), {
      status: info.status,
      name,
      category: item.subtitle || item.category || '',
      summary: info.summary || item.description || '',
      palette: info.palette || [],
      tools: info.tools || [],
      shots: info.shots || [],
      thumbs: card ? card.thumbs : [],
    });
    texture.needsUpdate = true;
    if (gl.initTexture) gl.initTexture(texture);
  }, [card, fontsReady, item, canvas, texture, gl]);

  useFrame((state, delta) => {
    const group = inner.current;
    const holder = outer.current;
    if (!group || !holder) return;

    if (closing) {
      clock.current = Math.max(0, clock.current - delta);
      if (clock.current <= 0 && !exited.current) {
        exited.current = true;
        if (onExited) onExited();
      }
    } else {
      clock.current = Math.min(DURATION, clock.current + delta);
    }
    const p = clock.current / DURATION;

    const grow = easeOutBack(clamp01(p / 0.75));
    const settle = easeOutCubic(clamp01(p));
    const scale = 0.12 + 0.88 * grow;

    group.scale.setScalar(Math.max(0.01, scale));
    group.position.y = (1 - settle) * -0.55 + Math.sin(state.clock.elapsedTime * 1.2) * 0.012 * settle;
    if (spin.current) spin.current.rotation.y = (1 - easeOutCubic(clamp01(p / 0.9))) * -Math.PI * 0.95;
    if (panel.current) panel.current.opacity = clamp01(p / 0.3);

    if (glow.current && glowMaterial.current) {
      const r = clamp01(p / 0.9);
      glow.current.scale.setScalar(0.7 + easeOutCubic(r) * 0.55);
      glowMaterial.current.opacity = Math.sin(Math.min(1, r * 1.1) * Math.PI) * 0.6;
      glow.current.visible = r < 1;
    }

    if (sparks.current && sparkMaterial.current) {
      const s = clamp01(p / 1);
      sparks.current.scale.setScalar(0.4 + easeOutCubic(s) * 1.1);
      sparkMaterial.current.opacity = (1 - s) ** 1.3;
      sparks.current.visible = s < 1;
    }

    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    cam.getWorldPosition(target);
    holder.rotation.y = Math.atan2(target.x - holder.position.x, target.z - holder.position.z);
  });

  const stop = (event) => event.stopPropagation();

  return (
    <group ref={outer} position={position}>
      <group ref={inner}>
        <mesh ref={glow} position={[0, 0, -0.03]} renderOrder={TOP - 2} raycast={() => null}>
          <planeGeometry args={[PANEL_W * 1.9, PANEL_H * 2]} />
          <meshBasicMaterial
            ref={glowMaterial}
            map={glowMap}
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        <points ref={sparks} position={[0, 0, 0.05]} renderOrder={TOP - 1} raycast={() => null}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[sparkData, 3]} />
          </bufferGeometry>
          <pointsMaterial
            ref={sparkMaterial}
            color="#fff1c9"
            size={0.04}
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </points>

        <group ref={spin}>
          <mesh onClick={stop} onPointerDown={stop} renderOrder={TOP} raycast={priorityRaycast}>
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
            position={[(CLOSE_X - CANVAS_W / 2) * SCALE, (CANVAS_H / 2 - CLOSE_Y) * SCALE, 0.02]}
            renderOrder={TOP + 1}
            raycast={closeRaycast}
            onClick={(event) => {
              event.stopPropagation();
              if (closing) return;
              playClick();
              onClose();
            }}
            onPointerOver={(event) => {
              event.stopPropagation();
              playHover();
            }}
          >
            <planeGeometry args={[0.24, 0.24]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

export default ProjectPopup;