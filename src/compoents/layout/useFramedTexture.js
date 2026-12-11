import { useEffect, useRef, useState } from 'react';
import { CanvasTexture, SRGBColorSpace, Texture } from 'three';
import { analyzeFrame, loadImage } from './frameAnalysis';

const MAX_SIZE = 768;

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
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
};

const useFramedTexture = (frame, photoUrl) => {
  const frameSrc = frame ? frame.src : null;
  const frameShape = frame ? frame.shape : 'square';
  const [info, setInfo] = useState(null);
  const [frameTexture, setFrameTexture] = useState(null);
  const [photoTexture, setPhotoTexture] = useState(null);
  const [plainAspect, setPlainAspect] = useState(0);
  const photoRef = useRef(null);

  useEffect(() => {
    setInfo(null);
    setFrameTexture(null);
    if (!frameSrc) return undefined;

    let alive = true;
    let created = null;

    analyzeFrame(frameSrc, frameShape)
      .then((result) => {
        if (!alive) return;
        created = makeTexture(result.image, Texture);
        setInfo(result);
        setFrameTexture(created);
      })
      .catch((error) => console.error('VR frame failed to build:', frameSrc, error));

    return () => {
      alive = false;
      if (created) created.dispose();
    };
  }, [frameSrc, frameShape]);

  useEffect(() => {
    if (frameSrc && !info) return undefined;

    let alive = true;

    const replace = (next) => {
      if (photoRef.current) photoRef.current.dispose();
      photoRef.current = next;
      setPhotoTexture(next);
    };

    const photoPromise = photoUrl
      ? loadImage(photoUrl).catch((error) => {
          console.error('VR photo failed to load:', photoUrl, error);
          return null;
        })
      : Promise.resolve(null);

    if (frameSrc) {
      photoPromise.then((photo) => {
        if (alive) replace(makeTexture(composeLayer(info, photo), CanvasTexture));
      });
    } else if (photoUrl) {
      photoPromise.then((photo) => {
        if (!alive || !photo) return;
        setPlainAspect(photo.naturalWidth / photo.naturalHeight);
        replace(makeTexture(photo, Texture));
      });
    }

    return () => {
      alive = false;
    };
  }, [info, photoUrl, frameSrc]);

  useEffect(
    () => () => {
      if (photoRef.current) photoRef.current.dispose();
    },
    []
  );

  const aspect = info ? info.image.naturalWidth / info.image.naturalHeight : plainAspect;

  return { frameTexture, photoTexture, aspect };
};

export default useFramedTexture;