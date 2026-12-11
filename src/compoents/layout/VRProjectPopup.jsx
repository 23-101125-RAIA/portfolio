import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { loadProjectInfo } from './projectInfo';
import { loadImage } from './frameAnalysis';

const CANVAS_W = 1400;
const CANVAS_H = 1050;
const PANEL_W = 3.2;
const PANEL_H = (PANEL_W * CANVAS_H) / CANVAS_W;
const SCALE = PANEL_W / CANVAS_W;
const CLOSE_X = CANVAS_W - 90;
const CLOSE_Y = 90;
const FONT = '"Philosopher", serif';

const PAPER = '#f3e6c8';
const LIGHT_GOLD = '#fff3da';
const GOLD = '#cfa05a';
const GREEN = '#1c573a';
const WINE = '#8a1a2c';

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

const drawCover = (ctx, image, x, y, w, h) => {
  const scale = Math.max(w / image.width, h / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
};

const paintVelvet = (ctx) => {
  roundRect(ctx, 14, 14, CANVAS_W - 28, CANVAS_H - 28, 46);
  const base = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H * 0.32, 80, CANVAS_W / 2, CANVAS_H / 2, CANVAS_W * 0.8);
  base.addColorStop(0, '#1c573a');
  base.addColorStop(0.6, '#1c573a');
  base.addColorStop(1, '#1c573a');
  ctx.fillStyle = base;
  ctx.fill();

  ctx.save();
  ctx.clip();
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 7000; i += 1) {
    ctx.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(random() * CANVAS_W, random() * CANVAS_H, 2, 2);
  }
  const sheen = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();

  roundRect(ctx, 14, 14, CANVAS_W - 28, CANVAS_H - 28, 46);
  ctx.lineWidth = 10;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  roundRect(ctx, 38, 38, CANVAS_W - 76, CANVAS_H - 76, 32);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgb(255, 243, 218,0.6)';
  ctx.stroke();
};

const draw = (ctx, data) => {
  const left = 92;
  const width = CANVAS_W - left * 2;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  paintVelvet(ctx);

  ctx.beginPath();
  ctx.arc(CLOSE_X, CLOSE_Y, 36, 0, Math.PI * 2);
  ctx.fillStyle = WINE;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CLOSE_X - 14, CLOSE_Y - 14);
  ctx.lineTo(CLOSE_X + 14, CLOSE_Y + 14);
  ctx.moveTo(CLOSE_X + 14, CLOSE_Y - 14);
  ctx.lineTo(CLOSE_X - 14, CLOSE_Y + 14);
  ctx.stroke();

  let size = 70;
  ctx.fillStyle = PAPER;
  ctx.font = `bold ${size}px ${FONT}`;
  while (size > 38 && ctx.measureText(data.name).width > CANVAS_W - 330) {
    size -= 2;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  ctx.fillText(data.name, left, 140);

  if (data.category) {
    ctx.font = `36px ${FONT}`;
    ctx.fillStyle = LIGHT_GOLD;
    ctx.fillText(fit(ctx, data.category, CANVAS_W - 330), left, 192);
  }

  ctx.fillStyle = 'rgba(227,184,119,0.7)';
  ctx.fillRect(left, 226, width, 3);

  if (data.status === 'loading') {
    ctx.font = `44px ${FONT}`;
    ctx.fillStyle = PAPER;
    ctx.textAlign = 'center';
    ctx.fillText('Loading project info…', CANVAS_W / 2, 560);
    ctx.textAlign = 'left';
    return;
  }

  ctx.font = `39px ${FONT}`;
  ctx.fillStyle = PAPER;
  wrap(ctx, data.summary || '', width, 3).forEach((line, i) => ctx.fillText(line, left, 300 + i * 54));

  if (data.status !== 'ready') {
    ctx.font = `34px ${FONT}`;
    ctx.fillStyle = LIGHT_GOLD;
    ctx.fillText('More details for this exhibit are coming soon.', left, 540);
    return;
  }

  if (data.palette.length) {
    ctx.font = `bold 36px ${FONT}`;
    ctx.fillStyle = LIGHT_GOLD;
    ctx.fillText('Color Palette', left, 512);
    data.palette.forEach((color, i) => {
      ctx.beginPath();
      ctx.arc(left + 310 + i * 76, 499, 29, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
    });
  }

  if (data.tools.length) {
    ctx.font = `bold 36px ${FONT}`;
    ctx.fillStyle = LIGHT_GOLD;
    ctx.fillText('Tools', left, 596);
    ctx.font = `30px ${FONT}`;
    let x = left + 150;
    data.tools.forEach((tool) => {
      const pill = ctx.measureText(tool).width + 46;
      if (x + pill > left + width) return;
      roundRect(ctx, x, 556, pill, 52, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.fillStyle = GREEN;
      ctx.fillText(tool, x + 23, 593);
      x += pill + 16;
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
      roundRect(ctx, x, y, w, h, 22);
      ctx.clip();
      const image = data.images[i];
      if (image) {
        drawCover(ctx, image, x, y, w, h);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
      roundRect(ctx, x, y, w, h, 22);
      ctx.lineWidth = 4;
      ctx.strokeStyle = GOLD;
      ctx.stroke();
    });
  }
};

const ProjectPopup = ({ item, position, onClose }) => {
  const [info, setInfo] = useState({ status: 'loading' });
  const [images, setImages] = useState([]);
  const [fontsReady, setFontsReady] = useState(false);
  const outer = useRef();
  const inner = useRef();
  const panel = useRef();
  const progress = useRef(0);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new Vector3(), []);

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
    setInfo({ status: 'loading' });
    loadProjectInfo(item)
      .then((result) => alive && setInfo(result))
      .catch(() => alive && setInfo({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [item]);

  useEffect(() => {
    setImages([]);
    if (info.status !== 'ready' || !info.shots.length) return undefined;
    let alive = true;
    info.shots.forEach((src, index) => {
      loadImage(src)
        .catch(() => null)
        .then((image) => {
          if (!alive || !image) return;
          setImages((current) => {
            const next = current.slice();
            next[index] = image;
            return next;
          });
        });
    });
    return () => {
      alive = false;
    };
  }, [info]);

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
    const name = (info.name || item.title || '').replace(/^\s*\d+\s*\/\s*/, '');
    draw(canvas.getContext('2d'), {
      status: info.status,
      name,
      category: item.subtitle || item.category || '',
      summary: info.summary || item.description || '',
      palette: info.palette || [],
      tools: info.tools || [],
      shots: info.shots || [],
      images,
    });
    texture.needsUpdate = true;
  }, [info, images, fontsReady, item, canvas, texture]);

  useFrame((state, delta) => {
    const group = inner.current;
    const holder = outer.current;
    if (!group || !holder) return;

    progress.current = Math.min(1, progress.current + delta * 2.6);
    const p = progress.current;
    const ease = 1 - (1 - p) ** 3;
    group.scale.setScalar((0.55 + 0.45 * ease) * (1 + Math.sin(p * Math.PI) * 0.06));
    group.position.y = Math.sin(state.clock.elapsedTime * 1.2) * 0.02 - (1 - ease) * 0.25;
    if (panel.current) panel.current.opacity = ease;

    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera;
    cam.getWorldPosition(target);
    holder.rotation.y = Math.atan2(target.x - holder.position.x, target.z - holder.position.z);
  });

  const stop = (event) => event.stopPropagation();

  return (
    <group ref={outer} position={position}>
      <group ref={inner}>
        <mesh position={[0.05, -0.06, -0.015]}>
          <planeGeometry args={[PANEL_W, PANEL_H]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
        </mesh>

        <mesh onClick={stop} onPointerDown={stop}>
          <planeGeometry args={[PANEL_W, PANEL_H]} />
          <meshBasicMaterial ref={panel} map={texture} transparent opacity={0} toneMapped={false} />
        </mesh>

        <mesh
          position={[(CLOSE_X - CANVAS_W / 2) * SCALE, (CANVAS_H / 2 - CLOSE_Y) * SCALE, 0.02]}
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
        >
          <planeGeometry args={[0.32, 0.32]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};

export default ProjectPopup;