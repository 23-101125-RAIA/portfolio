import clickSrc from '../../assets/audio/magic-click.mp3';
import hoverSrc from '../../assets/audio/magic-hover.mp3';
import { duckMusic, setMusicLevel } from '../common/bgMusic';

const CLICK_VOLUME = 1;
const HOVER_VOLUME = 0.8;
const HOVER_GAP = 120;
const VR_MUSIC_LEVEL = 0.7;
const POOL_SIZE = 4;

const pools = { click: null, hover: null };
const cursor = { click: 0, hover: 0 };
let lastHover = 0;

const makePool = (src, volume) =>
  Array.from({ length: POOL_SIZE }, () => {
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.volume = volume;
    return audio;
  });

const ensurePools = () => {
  if (typeof Audio === 'undefined') return false;
  if (!pools.click) pools.click = makePool(clickSrc, CLICK_VOLUME);
  if (!pools.hover) pools.hover = makePool(hoverSrc, HOVER_VOLUME);
  return true;
};

const play = (kind) => {
  if (!ensurePools()) return;
  const list = pools[kind];
  const audio = list[cursor[kind]];
  cursor[kind] = (cursor[kind] + 1) % list.length;
  try {
    audio.currentTime = 0;
    const result = audio.play();
    if (result && result.catch) result.catch(() => {});
  } catch (error) {
    cursor[kind] = (cursor[kind] + 1) % list.length;
  }
};

export const preloadClick = () => {
  ensurePools();
};

export const playClick = () => {
  duckMusic(0.2, 650);
  play('click');
};

export const playHover = () => {
  const now = performance.now();
  if (now - lastHover < HOVER_GAP) return;
  lastHover = now;
  duckMusic(0.5, 220);
  play('hover');
};

export const enterVRMusic = () => {
  setMusicLevel(VR_MUSIC_LEVEL);
};

export const leaveVRMusic = () => {
  setMusicLevel(1);
};
