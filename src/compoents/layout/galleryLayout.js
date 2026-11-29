import starImg from '../../assets/imgs/star.png';
import birdsImg from '../../assets/imgs/birds.png';
import flowerYellowImg from '../../assets/imgs/flower-yellow.png';
import hummingbirdImg from '../../assets/imgs/hummingbird.png';
import featherImg from '../../assets/imgs/sfeather.png';
import flowerGreenImg from '../../assets/imgs/flower-green.png';
import butterflyImg from '../../assets/imgs/butterfly.png';
import frameSquareImg from '../../assets/imgs/frame-square.png';
import frameOvalImg from '../../assets/imgs/frame-oval.png';
import frameCircleImg from '../../assets/imgs/frame-circle.png';

const FRAME_BY_SHAPE = {
  square: frameSquareImg,
  oval: frameOvalImg,
  circle: frameCircleImg,
};

export const CANVAS = { width: 554, height: 516 };

export const HERO_ASPECT = CANVAS.width / CANVAS.height;

export const FRAME_RATIO = { square: 1.2, oval: 1.32, circle: 1.01 };

export const toPercent = (item) => ({
  left: (item.x / CANVAS.width) * 100,
  top: (item.y / CANVAS.height) * 100,
  width: (item.w / CANVAS.width) * 100,
});

export const FRAME_SLOTS = [
  { shape: 'square', x: -34, y: 36,  w: 116, rotate: 0, amp: 1.1, idle: 7.2, hang: 1.1, phase: 0.4 },
  { shape: 'circle', x: 74,  y: 176, w: 116, rotate: 0, amp: 1.2, idle: 9,   hang: 2.0, phase: 2.1 },
  { shape: 'oval',   x: -62, y: 300, w: 148, rotate: 0, amp: 0.8, idle: 8.4, hang: 1.4, phase: 1.2 },
  { shape: 'square', x: 196, y: 300, w: 108, rotate: 0, amp: 0.9, idle: 10,  hang: 2.4, phase: 3.0 },
  { shape: 'oval',   x: 334, y: 370, w: 100, rotate: 0, amp: 1.0, idle: 6.6, hang: 1.7, phase: 0.9 },
  { shape: 'square', x: 488, y: 340, w: 134, rotate: 0, amp: 0.8, idle: 9.6, hang: 2.2, phase: 2.6 },
  { shape: 'circle', x: 362, y: 209, w: 112, rotate: 0, amp: 1.1, idle: 7.8, hang: 1.3, phase: 1.7 },
  { shape: 'oval',   x: 480, y: 96,  w: 88,  rotate: 0, amp: 0.9, idle: 8.8, hang: 1.9, phase: 3.4 },
];

const FRAMES = FRAME_SLOTS.map((slot) => ({ src: FRAME_BY_SHAPE[slot.shape], shape: slot.shape }));

export const getFrame = (index) => FRAMES[index % FRAMES.length];

export const DECOR = [
  { id: 'hummingbird', src: hummingbirdImg,  anim: 'bob',     x: 386, y: 108, w: 60, rotate: 0,   z: 3, dur: 5,   delay: 0 },
  { id: 'feather-1',   src: featherImg,      anim: 'hop',  x: 20,  y: 212 , w: 50, rotate: -20, z: 1, dur: 9,   delay: 1 },
  { id: 'butterfly',   src: butterflyImg,    anim: 'flutter', x: 125, y: 100 , w: 31, rotate: -8,  z: 3, dur: 4,   delay: 0.5 },
  { id: 'leaf-1',      src: flowerGreenImg,  anim: 'sway',   x: 234, y: 250,  w: 24, rotate: 15,  z: 1, dur: 7,   delay: 2 },
  { id: 'flower-1',    src: flowerYellowImg, anim: 'sway',    x: 420, y: 196, w: 59, rotate: 12,  z: 1, dur: 7,   delay: 0.8 },
  { id: 'star-1',      src: starImg,         anim: 'shine',   x: 330, y: 298, w: 28, rotate: 0,   z: 1, dur: 4,   delay: 0 },
  { id: 'star-2',      src: starImg,         anim: 'shine',   x: 140, y: 330, w: 27, rotate: 0,   z: 1, dur: 5.5, delay: 1.5 },
  { id: 'star-3',      src: starImg,         anim: 'shine',   x: 510, y: 252, w: 26, rotate: 0,   z: 1, dur: 3.6, delay: 0.7 },
  { id: 'leaf-2',      src: flowerGreenImg,  anim: 'sway',   x: 446, y: 408, w: 24, rotate: -20, z: 1, dur: 6,   delay: 1 },
  { id: 'birds',       src: birdsImg,        anim: 'bob',     x: 118, y: 440, w: 87, rotate: 0,   z: 1, dur: 6,   delay: 0.3 },
  { id: 'feather-2',   src: featherImg,      anim: 'hop',  x: 260, y: 450, w: 60, rotate: -120,  z: 1, dur: 11,  delay: 2 },
  { id: 'feather-3',   src: featherImg,      anim: 'hop',  x: 304, y: 230, w: 50, rotate: 80,  z: 1, dur: 11,  delay: 2 },
  { id: 'flower-2',    src: flowerYellowImg, anim: 'sway',    x: 40,  y: 318, w: 73, rotate: 12,  z: 1, dur: 8,   delay: 1.2 },
];