import React, { useEffect, useMemo, useState } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { loadImage } from './frameAnalysis';
import dividerImg from '../../assets/imgs/divider.png';

const CANVAS_W = 1920;
const CANVAS_H = 1080;
const PANEL_W = 5.6;
const PANEL_H = (PANEL_W * CANVAS_H) / CANVAS_W;
const FONT = '"Philosopher", serif';
const GOLD = '#b98a4b';
const GREEN = '#1f6044';

const draw = (ctx, divider) => {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '8px';

  ctx.fillStyle = GOLD;
  ctx.font = `bold 130px ${FONT}`;
  ctx.fillText('THIS IS', CANVAS_W / 2, 340);

  let size = 220;
  ctx.fillStyle = GREEN;
  ctx.font = `bold ${size}px ${FONT}`;
  while (size > 80 && ctx.measureText('THE WHOLE GALLERY').width > 1640) {
    size -= 6;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  ctx.fillText('THE WHOLE GALLERY', CANVAS_W / 2, 580);

  if (divider) {
    const width = 1050;
    ctx.drawImage(divider, (CANVAS_W - width) / 2, 700, width, (divider.height / divider.width) * width);
  }
};

const VREndPiece = ({ position, rotation }) => {
  const [divider, setDivider] = useState(null);
  const [fontReady, setFontReady] = useState(false);

  const { canvas, texture } = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = CANVAS_W;
    element.height = CANVAS_H;
    const map = new CanvasTexture(element);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return { canvas: element, texture: map };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    let alive = true;
    loadImage(dividerImg)
      .catch(() => null)
      .then((image) => {
        if (alive) setDivider(image);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    document.fonts
      .load(`bold 130px ${FONT}`)
      .catch(() => {})
      .then(() => {
        if (alive) setFontReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!fontReady) return;
    draw(canvas.getContext('2d'), divider);
    texture.needsUpdate = true;
  }, [divider, fontReady, canvas, texture]);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 2.62, 0]}>
        <planeGeometry args={[PANEL_W, PANEL_H]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
};

export default VREndPiece;