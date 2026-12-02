import { useEffect, useState } from 'react';
import { CanvasTexture, SRGBColorSpace, Texture } from 'three';
import { analyzeFrame, loadImage } from './frameAnalysis';

const MAX_SIZE = 1024;
const EMPTY = { frameTexture: null, photoTexture: null, aspect: 0 };

const drawCover = (ctx, image, x, y, width, height) => {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
};

const composeLayer = (info, photo) => {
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
  const ctx = layer.getContext('2d');

  ctx.save();
  if (!info.mask) {
    ctx.beginPath();
    if (info.radius === '50%') {
      ctx.ellipse(x + boxWidth / 2, y + boxHeight / 2, boxWidth / 2, boxHeight / 2, 0, 0, Math.PI * 2);
    } else {
      ctx.rect(x, y, boxWidth, boxHeight);
    }
    ctx.clip();
  }

  if (photo) {
    drawCover(ctx, photo, x, y, boxWidth, boxHeight);
  } else {
    ctx.fillStyle = '#fff3da';
    ctx.fillRect(x, y, boxWidth, boxHeight);
  }
  ctx.restore();

  if (info.mask) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(info.mask, 0, 0, width, height);
  }

  return layer;
};

const makeTexture = (source, Type) => {
  const texture = new Type(source);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
};

const useFramedTexture = (frame, photoUrl) => {
  const [layers, setLayers] = useState(EMPTY);
  const frameSrc = frame ? frame.src : null;
  const frameShape = frame ? frame.shape : 'square';

  useEffect(() => {
    let active = true;
    const created = [];

    const run = async () => {
      const photoPromise = photoUrl
        ? loadImage(photoUrl).catch((error) => {
            console.error('VR photo failed to load:', photoUrl, error);
            return null;
          })
        : Promise.resolve(null);

      if (!frameSrc) {
        const photo = await photoPromise;
        if (!active || !photo) return;
        const plain = makeTexture(photo, Texture);
        created.push(plain);
        setLayers({
          frameTexture: null,
          photoTexture: plain,
          aspect: photo.naturalWidth / photo.naturalHeight,
        });
        return;
      }

      const info = await analyzeFrame(frameSrc, frameShape);
      if (!active) return;

      const aspect = info.image.naturalWidth / info.image.naturalHeight;
      const frameTexture = makeTexture(info.image, Texture);
      created.push(frameTexture);
      setLayers({ frameTexture, photoTexture: null, aspect });

      const photo = await photoPromise;
      if (!active) return;

      const photoTexture = makeTexture(composeLayer(info, photo), CanvasTexture);
      created.push(photoTexture);
      setLayers({ frameTexture, photoTexture, aspect });
    };

    run().catch((error) => console.error('VR frame failed to build:', frameSrc, error));

    return () => {
      active = false;
      created.forEach((texture) => texture.dispose());
    };
  }, [frameSrc, frameShape, photoUrl]);

  return layers;
};

export default useFramedTexture;