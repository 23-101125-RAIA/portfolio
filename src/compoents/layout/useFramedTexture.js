import { useEffect, useState } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { analyzeFrame, loadImage } from './frameAnalysis';

const MAX_SIZE = 1024;

const drawCover = (ctx, image, x, y, width, height) => {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
};

const compose = (info, photo) => {
  const scale = Math.min(1, MAX_SIZE / Math.max(info.image.naturalWidth, info.image.naturalHeight));
  const width = Math.round(info.image.naturalWidth * scale);
  const height = Math.round(info.image.naturalHeight * scale);

  const x = (info.bbox.left / 100) * width;
  const y = (info.bbox.top / 100) * height;
  const boxWidth = (info.bbox.width / 100) * width;
  const boxHeight = (info.bbox.height / 100) * height;

  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const layerCtx = layer.getContext('2d');

  layerCtx.save();
  if (!info.mask) {
    layerCtx.beginPath();
    if (info.radius === '50%') {
      layerCtx.ellipse(x + boxWidth / 2, y + boxHeight / 2, boxWidth / 2, boxHeight / 2, 0, 0, Math.PI * 2);
    } else {
      layerCtx.rect(x, y, boxWidth, boxHeight);
    }
    layerCtx.clip();
  }

  if (photo) {
    drawCover(layerCtx, photo, x, y, boxWidth, boxHeight);
  } else {
    layerCtx.fillStyle = '#fff3da';
    layerCtx.fillRect(x, y, boxWidth, boxHeight);
  }
  layerCtx.restore();

  if (info.mask) {
    layerCtx.globalCompositeOperation = 'destination-in';
    layerCtx.drawImage(info.mask, 0, 0, width, height);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(layer, 0, 0);
  ctx.drawImage(info.image, 0, 0, width, height);
  return canvas;
};

const useFramedTexture = (frame, photoUrl) => {
  const [texture, setTexture] = useState(null);
  const frameSrc = frame ? frame.src : null;
  const frameShape = frame ? frame.shape : 'square';

  useEffect(() => {
    let active = true;
    let created = null;

    const build = async () => {
      const photo = photoUrl ? await loadImage(photoUrl).catch(() => null) : null;
      let canvas;

      if (frameSrc) {
        const info = await analyzeFrame(frameSrc, frameShape);
        canvas = compose(info, photo);
      } else if (photo) {
        canvas = document.createElement('canvas');
        canvas.width = photo.naturalWidth;
        canvas.height = photo.naturalHeight;
        canvas.getContext('2d').drawImage(photo, 0, 0);
      } else {
        return;
      }

      if (!active) return;
      created = new CanvasTexture(canvas);
      created.colorSpace = SRGBColorSpace;
      created.anisotropy = 8;
      setTexture(created);
    };

    build().catch(() => {});

    return () => {
      active = false;
      if (created) created.dispose();
    };
  }, [frameSrc, frameShape, photoUrl]);

  return texture;
};

export default useFramedTexture;