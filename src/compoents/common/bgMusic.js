import { useSyncExternalStore } from 'react';
import bgMusic from '../../assets/audio/sonican-enchanted-fantasy-356791.mp3';

const MUTE_KEY = 'bg-music-muted';
const BASE_VOLUME = 0.4;

const readMuted = () => {
    try {
        return sessionStorage.getItem(MUTE_KEY) === '1';
    } catch {
        return false;
    }
};

let audio = null;
let muted = readMuted();
let suspended = 0;
let started = false;
let inited = false;
let armed = false;
let on = false;
let duckLevel = 1;
let duckTarget = 1;
let duckUntil = 0;
let duckTimer = null;
let sceneLevel = 1;
let sceneCurrent = 1;

const listeners = new Set();

const emit = () => {
    on = !muted && started;
    listeners.forEach((fn) => fn());
};

const getAudio = () => {
    if (!audio) {
        audio = new Audio(bgMusic);
        audio.loop = true;
        audio.volume = BASE_VOLUME * duckLevel * sceneCurrent;
        audio.preload = 'auto';
    }
    return audio;
};

const onInteraction = (e) => {
    disarm();
    if (e.target.closest && e.target.closest('.sound-btn')) return;
    sync();
};

const arm = () => {
    if (armed) return;
    armed = true;
    document.addEventListener('pointerdown', onInteraction);
    document.addEventListener('keydown', onInteraction);
};

function disarm() {
    armed = false;
    document.removeEventListener('pointerdown', onInteraction);
    document.removeEventListener('keydown', onInteraction);
}

function sync() {
    const a = getAudio();

    if (muted || suspended > 0) {
        a.pause();
    } else if (a.paused) {
        a.play()
            .then(() => {
                started = true;
                emit();
            })
            .catch(arm);
    }

    emit();
}

const stepDuck = () => {
    const now = performance.now();
    const active = now < duckUntil;
    const goal = active ? duckTarget : 1;
    const speed = goal < duckLevel ? 0.45 : 0.08;
    duckLevel += (goal - duckLevel) * speed;
    if (Math.abs(goal - duckLevel) < 0.005) duckLevel = goal;
    sceneCurrent += (sceneLevel - sceneCurrent) * 0.05;
    if (Math.abs(sceneLevel - sceneCurrent) < 0.003) sceneCurrent = sceneLevel;
    if (audio) audio.volume = BASE_VOLUME * duckLevel * sceneCurrent;

    if (active || duckLevel < 1 || sceneCurrent !== sceneLevel) {
        duckTimer = setTimeout(stepDuck, 16);
    } else {
        duckTimer = null;
        duckTarget = 1;
    }
};

export const duckMusic = (level = 0.3, duration = 600) => {
    const now = performance.now();
    duckTarget = now < duckUntil ? Math.min(duckTarget, level) : level;
    duckUntil = Math.max(duckUntil, now + duration);
    if (!duckTimer) stepDuck();
};

export const setMusicLevel = (level = 1) => {
    sceneLevel = Math.min(1, Math.max(0, level));
    if (!duckTimer) stepDuck();
};

export const initMusic = () => {
    if (inited) return;
    inited = true;
    sync();
};

export const suspendMusic = () => {
    suspended += 1;
    sync();
};

export const resumeMusic = () => {
    suspended = Math.max(0, suspended - 1);
    sync();
};

export const toggleMusic = () => {
    muted = on;

    try {
        sessionStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {}

    sync();
};

const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

const getSnapshot = () => on;

export const useMusicOn = () => useSyncExternalStore(subscribe, getSnapshot);