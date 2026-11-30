import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { CanvasTexture, ClampToEdgeWrapping, SRGBColorSpace, Texture } from 'three';
import { analyzeFrame, loadImage } from './frameAnalysis';

const MAX_PHOTO = 1024;
const PHOTO_LAYER = 0;
const FRAME_LAYER = 0.006;

const frameTextures = new WeakMap();
const maskTextures = new WeakMap();

const frameTextureFor = (info) => {
  if (!frameTextures.has(info)) {
    const texture = new Texture(info.image);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    frameTextures.set(info, texture);
  }
  return frameTextures.get(info);
};

const maskTextureFor = (info) => {
  if (!info.mask) return null;
  if (!maskTextures.has(info)) maskTextures.set(info, new CanvasTexture(info.mask));
  return maskTextures.get(info);
};

export const useFrameInfo = (frame) => {
  const [info, setInfo] = useState(null);
  const src = frame ? frame.src : null;
  const shape = frame ? frame.shape : 'square';

  useEffect(() => {
    if (!src) return undefined;
    let active = true;
    analyzeFrame(src, shape)
      .then((result) => {
        if (active) setInfo(result);
      })
      .catch((error) => console.error('VR frame failed to load:', error));
    return () => {
      active = false;
    };
  }, [src, shape]);

  return info;
};

const usePhotoTexture = (url) => {
  const [texture, setTexture] = useState(null);

  useEffect(() => {
    if (!url) return undefined;
    let active = true;
    let created = null;

    loadImage(url)
      .then((image) => {
        if (!active) return;
        const scale = Math.min(1, MAX_PHOTO / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        created = new CanvasTexture(canvas);
        created.colorSpace = SRGBColorSpace;
        created.anisotropy = 8;
        created.wrapS = ClampToEdgeWrapping;
        created.wrapT = ClampToEdgeWrapping;
        setTexture(created);
      })
      .catch((error) => console.error('VR photo failed to load:', url, error));

    return () => {
      active = false;
      if (created) created.dispose();
    };
  }, [url]);

  return texture;
};

export const frameSize = (info, maxHeight, maxWidth) => {
  if (!info) return { width: 1.4, height: maxHeight };
  const height = Math.min(maxHeight, maxWidth / info.aspect);
  return { width: height * info.aspect, height };
};

const VRFrameArt = ({ info, photoUrl, width, height, y }) => {
  const photo = usePhotoTexture(photoUrl);
  const frameTexture = useMemo(() => (info ? frameTextureFor(info) : null), [info]);
  const mask = useMemo(() => (info ? maskTextureFor(info) : null), [info]);

  useLayoutEffect(() => {
    if (!photo || !info) return;
    const holeLeft = info.bbox.left / 100;
    const holeTop = info.bbox.top / 100;
    const holeWidth = info.bbox.width / 100;
    const holeHeight = info.bbox.height / 100;
    const centerX = holeLeft + holeWidth / 2;
    const centerY = 1 - (holeTop + holeHeight / 2);
    const holeAspect = (holeWidth * width) / (holeHeight * height);
    const photoAspect = photo.image.width / photo.image.height;
    const scaleX = Math.min(1, holeAspect / photoAspect);
    const scaleY = Math.min(1, photoAspect / holeAspect);
    photo.repeat.set(scaleX / holeWidth, scaleY / holeHeight);
    photo.offset.set(0.5 - (centerX * scaleX) / holeWidth, 0.5 - (centerY * scaleY) / holeHeight);
  }, [photo, info, width, height]);

  if (!info) return null;

  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, 0, PHOTO_LAYER]}>
        <planeGeometry args={[width, height]} />
        {photo ? (
          <meshBasicMaterial map={photo} alphaMap={mask} transparent toneMapped={false} />
        ) : (
          <meshBasicMaterial color="#fff3da" alphaMap={mask} transparent toneMapped={false} />
        )}
      </mesh>
      <mesh position={[0, 0, FRAME_LAYER]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={frameTexture} transparent alphaTest={0.02} toneMapped={false} />
      </mesh>
    </group>
  );
};

export default VRFrameArt;