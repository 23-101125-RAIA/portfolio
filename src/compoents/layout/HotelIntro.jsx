import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import HotelScene from './HotelScene';
import VintageButtonSecondary from '../common/VintageButtonSecondary';
import './HotelIntro.css';
import { isTouch, localRect, swipeForward, toLocalPoint } from '../../utils/screen';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => v * v * (3 - 2 * v);

const HotelIntro = ({ leaving = false, onEnter, onExited }) => {
    const rootRef = useRef(null);
    const lightRef = useRef(null);
    const doneRef = useRef(false);
    const tweenRef = useRef(null);
    const phaseRef = useRef('street');
    const rig = useRef({ door: 0, doorTarget: 0, fly: 0 });
    const flyDoneRef = useRef(false);
    const [dpr] = useState(() => (isTouch() ? [1, 1.25] : [1, 1.75]));
    const [ready, setReady] = useState(false);
    const [phase, setPhase] = useState('street');
    const [fontsReady, setFontsReady] = useState(false);

    useEffect(() => {
        let alive = true;
        const fonts = document.fonts;
        if (!fonts || !fonts.load) {
            setFontsReady(true);
            return undefined;
        }
        Promise.all([fonts.load('90px Aestera'), fonts.load('700 40px Philosopher')])
            .catch(() => null)
            .then(() => alive && setFontsReady(true));
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => () => tweenRef.current && tweenRef.current.kill(), []);

    useEffect(() => {
        // start on the first painted frame so scene setup time is not swallowed by the tween,
        // and use an ease that moves immediately (no slow-start hold)
        let tween = null;
        let raf2 = 0;
        const raf1 = requestAnimationFrame(() => {
            raf2 = requestAnimationFrame(() => {
                tween = gsap.to(rig.current, {
                    fly: 1,
                    duration: 8.5,
                    ease: 'sine.out',
                    onComplete: () => {
                        flyDoneRef.current = true;
                        setReady(true);
                    }
                });
            });
        });
        return () => {
            cancelAnimationFrame(raf1);
            cancelAnimationFrame(raf2);
            if (tween) tween.kill();
        };
    }, []);

    const skip = useCallback(() => {
        if (tweenRef.current) tweenRef.current.kill();
        gsap.killTweensOf(rig.current);
        flyDoneRef.current = true;
        phaseRef.current = 'skip';
        setPhase('skip');
        const tl = gsap.timeline();
        tl.to(rig.current, { fly: 1, duration: 1.4, ease: 'power2.out' });
        tl.to(rig.current, { doorTarget: 1, duration: 2.6, ease: 'power2.in' });
        tweenRef.current = tl;
    }, []);

    const handleProgress = useCallback(
        (d) => {
            if (lightRef.current) lightRef.current.style.opacity = String(smooth(clamp((d - 0.8) / 0.19)));
            if (phaseRef.current !== 'skip') {
                const next = d > 0.5 ? 'door' : 'street';
                if (next !== phaseRef.current) {
                    phaseRef.current = next;
                    setPhase(next);
                }
            }
            if (d > 0.985 && !doneRef.current) {
                doneRef.current = true;
                if (onEnter) onEnter();
            }
        },
        [onEnter]
    );

    useEffect(() => {
        const el = rootRef.current;
        if (!el) return undefined;
        const bump = (v) => {
            if (phaseRef.current === 'skip' || !flyDoneRef.current) return;
            if (tweenRef.current) tweenRef.current.kill();
            rig.current.doorTarget = clamp(rig.current.doorTarget + v);
        };
        let last = null;
        const onWheel = (e) => {
            e.preventDefault();
            bump((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) / 1500);
        };
        const onTouchStart = (e) => {
            last = toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
        };
        const onTouchMove = (e) => {
            e.preventDefault();
            const point = toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
            if (last) bump(swipeForward(last, point) / (localRect(el).height * 1.6));
            last = point;
        };
        const onKey = (e) => {
            if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
                e.preventDefault();
                bump(0.06);
            } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
                e.preventDefault();
                bump(-0.06);
            }
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        el.addEventListener('touchstart', onTouchStart, { passive: true });
        el.addEventListener('touchmove', onTouchMove, { passive: false });
        window.addEventListener('keydown', onKey);
        return () => {
            el.removeEventListener('wheel', onWheel);
            el.removeEventListener('touchstart', onTouchStart);
            el.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    useEffect(() => {
        if (!leaving) return undefined;
        const t = setTimeout(() => onExited && onExited(), 1900);
        return () => clearTimeout(t);
    }, [leaving, onExited]);

    return (
        <div ref={rootRef} className={`hotel-intro${leaving ? ' is-leaving' : ''}`}>
            <Canvas
                className="hotel-intro__canvas"
                dpr={dpr}
                resize={{ offsetSize: true, scroll: false }}
                frameloop={leaving ? 'never' : 'always'}
                camera={{ fov: 56, near: 0.1, far: 500, position: [0, 130, 105] }}
                gl={{ antialias: true, powerPreference: 'high-performance' }}
            >
                <HotelScene rig={rig.current} onProgress={handleProgress} fontsReady={fontsReady} />
            </Canvas>

            <div className="hotel-intro__vignette" />
            <div className="hotel-intro__grain" />
            <div className="hotel-intro__paper" />

            {phase !== 'skip' && (
                <VintageButtonSecondary className="hotel-intro__skip" onClick={skip}>
                    Skip
                </VintageButtonSecondary>
            )}

            {phase !== 'skip' && ready && (
                <div className={`hotel-intro__hint is-${phase}`}>
                    <svg className="hotel-intro__mouse" width="26" height="40" viewBox="0 0 26 40" aria-hidden="true">
                        <rect x="1.5" y="1.5" width="23" height="37" rx="11.5" fill="none" stroke="currentColor" strokeWidth="2" />
                        <circle className="hotel-intro__wheel" cx="13" cy="12" r="2.6" fill="currentColor" />
                    </svg>
                    <p className="hotel-intro__text">— Scroll to enter —</p>
                </div>
            )}

            <div ref={lightRef} className="hotel-intro__light" />
        </div>
    );
};

export default HotelIntro;