import React, { useEffect, useState } from 'react';
import { analyzeFrame } from './frameAnalysis';

const GalleryFrame = ({ frame, photo, alt, className = '', style, onClick }) => {
  const [info, setInfo] = useState(null);
  const frameSrc = frame ? frame.src : null;
  const frameShape = frame ? frame.shape : 'square';

  useEffect(() => {
    if (!frameSrc) return undefined;
    let active = true;
    analyzeFrame(frameSrc, frameShape)
      .then((result) => {
        if (active) setInfo(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [frameSrc, frameShape]);

  let maskStyle = {};
  if (info && info.maskUrl) {
    maskStyle = {
      WebkitMaskImage: `url(${info.maskUrl})`,
      maskImage: `url(${info.maskUrl})`,
      WebkitMaskSize: '100% 100%',
      maskSize: '100% 100%',
    };
  }

  const art = (
    <span className="gallery-frame__push">
      <span className="gallery-frame__body">
        <span className="gallery-frame__art">
          {frame && info && photo && (
            <span className="gallery-frame__window" style={maskStyle}>
              <img
                className="gallery-frame__photo"
                src={photo}
                alt=""
                draggable="false"
                style={{
                  left: `${info.bbox.left}%`,
                  top: `${info.bbox.top}%`,
                  width: `${info.bbox.width}%`,
                  height: `${info.bbox.height}%`,
                  borderRadius: info.maskUrl ? 0 : info.radius,
                }}
              />
            </span>
          )}

          {frame ? (
            <img className="gallery-frame__img" src={frame.src} alt={alt} draggable="false" />
          ) : (
            <img className="gallery-frame__plain" src={photo} alt={alt} draggable="false" />
          )}
        </span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`gallery-frame ${className}`}
        style={style}
        onClick={onClick}
        aria-label={alt ? `Open ${alt}` : 'Open gallery'}
      >
        {art}
      </button>
    );
  }

  return (
    <div className={`gallery-frame ${className}`} style={style}>
      {art}
    </div>
  );
};

export default GalleryFrame;