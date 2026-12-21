import React, { useState } from 'react';
import { isTouch } from '../../utils/screen';

const needsImage = () => /apple/i.test(navigator.vendor || '') || isTouch();

const AlphaVideo = ({ src, image, className, rate = 1, startAt = 0 }) => {
  const [showImage, setShowImage] = useState(needsImage);

  if (showImage) {
    return <img className={className} src={image} alt="" aria-hidden="true" draggable="false" decoding="async" />;
  }

  const handleReady = (event) => {
    const video = event.currentTarget;
    video.playbackRate = rate;
    if (startAt && video.duration) video.currentTime = video.duration * startAt;
  };

  return (
    <video
      className={className}
      src={src}
      autoPlay
      loop
      muted
      playsInline
      aria-hidden="true"
      disablePictureInPicture
      onLoadedMetadata={handleReady}
      onPlay={(event) => {
        event.currentTarget.playbackRate = rate;
      }}
      onError={() => setShowImage(true)}
    />
  );
};

export default AlphaVideo;
