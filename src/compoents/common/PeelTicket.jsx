import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import tearSound from '../../assets/audio/tanweraman-paper-rip-fast-252617.mp3';
import { localRect, toLocalPoint } from '../../utils/screen';
import './PeelTicket.css';

const W = 2000;
const H = 2000;
const TOP = 61;
const BOTTOM = 958;
const STRIPS = 28;
const STRIP_H = (BOTTOM - TOP) / STRIPS;
const PULL_RANGE = 450;
const BEND_RANGE = 280;
const TEAR_POINT = 0.55;
const FLY_MS = 750;
const LEFT_FALL_MS = 850;
const TEAR_NOTIFY_MS = 700;
const HINT_DELAY_MS = 900;
const HINT_CYCLE_MS = 2200;
const HINT_MOVE_MS = 1500;
const HINT_PEEL = 0.3;
const SCAN_SIZE = 500;
const TOUCH_TEAR_POINT = 0.22;
const TOUCH_TAP_SLOP = 12;
const MOUSE_TAP_SLOP = 3;
const MAX_DPR = 2;
const HAND_PATH =
    'M24 6c-4 0-7 3-7 7v31l-5-5c-3-3-7-3-10 0-2 2-2 6 0 9l17 22c3 4 8 7 14 7h11c10 0 17-8 17-18V37c0-4-2-6-6-6-3 0-5 2-5 4v-4c0-4-2-6-5-6s-6 2-6 5v-2c0-4-2-6-5-6s-4 2-4 4V13c0-4-2-7-6-7z';

const lineX = (y) => 1153 - 0.0594 * (y - 192);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const linear = (t) => t;

const STUB_CENTER_X = (lineX(BOTTOM) + W) / 2;
const STUB_CENTER_Y = (TOP + BOTTOM) / 2;
const LEFT_CENTER_X = lineX(BOTTOM) / 2;
const LEFT_CENTER_Y = (TOP + BOTTOM) / 2;

const DEG = Math.PI / 180;

const DEFAULT_VIEW = { x: 0, y: TOP, w: W, h: BOTTOM - TOP };

const findBounds = (image) => {
    const canvas = document.createElement('canvas');
    canvas.width = SCAN_SIZE;
    canvas.height = SCAN_SIZE;

    const ctx = canvas.getContext('2d');
    const ratio = Math.min(SCAN_SIZE / image.naturalWidth, SCAN_SIZE / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;

    ctx.drawImage(image, (SCAN_SIZE - width) / 2, (SCAN_SIZE - height) / 2, width, height);

    const { data } = ctx.getImageData(0, 0, SCAN_SIZE, SCAN_SIZE);
    let minX = SCAN_SIZE;
    let minY = SCAN_SIZE;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < SCAN_SIZE; y++) {
        for (let x = 0; x < SCAN_SIZE; x++) {
            if (data[(y * SCAN_SIZE + x) * 4 + 3] > 40) {
                minX = Math.min(minX, x);
                minY = Math.min(minY, y);
                maxX = Math.max(maxX, x);
                maxY = Math.max(maxY, y);
            }
        }
    }

    if (maxX < 0) return DEFAULT_VIEW;

    const unit = W / SCAN_SIZE;

    return {
        x: minX * unit,
        y: minY * unit,
        w: (maxX - minX + 1) * unit,
        h: (maxY - minY + 1) * unit
    };
};

const makeEdge = () => {
    const points = [];
    let seed = 7;

    const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };

    for (let y = TOP; y <= BOTTOM + 0.01; y += 5) {
        points.push([lineX(y) + (random() - 0.5) * 7, y]);
    }

    return points;
};

const makeStrip = (edge, i) => {
    const y0 = TOP + i * STRIP_H;
    const y1 = i === STRIPS - 1 ? H : TOP + (i + 1) * STRIP_H + 1.5;
    const yStart = i === 0 ? 0 : y0;
    const points = edge
        .filter(([, y]) => y >= y0 - 5 && y <= y1 + 5)
        .map(([x, y]) => [x, clamp(y, yStart, y1)]);

    if (i === 0) points.unshift([lineX(TOP), 0]);
    if (i === STRIPS - 1) points.push([lineX(BOTTOM), H]);

    return toPath([...points, [W, y1], [W, yStart]]);
};

const makeMain = (edge) =>
    toPath([
        [0, 0],
        [lineX(TOP) + 2, 0],
        ...edge.map(([x, y]) => [x + 2, y]),
        [lineX(BOTTOM) + 2, H],
        [0, H]
    ]);

const toPath = (points) => {
    const path = new Path2D();
    points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
    path.closePath();
    return path;
};

const rotateAt = (ctx, angle, x, y) => {
    ctx.translate(x, y);
    ctx.rotate(angle * DEG);
    ctx.translate(-x, -y);
};

const offsetWithin = (node, host) => {
    let x = 0;
    let y = 0;
    let current = node;

    while (current && current !== host) {
        x += current.offsetLeft;
        y += current.offsetTop;
        current = current.offsetParent;
    }

    return { x, y };
};

const PeelTicket = ({ src, alt, onGrab, onTear }) => {
    const [dragging, setDragging] = useState(false);
    const [view, setView] = useState(DEFAULT_VIEW);
    const [idle, setIdle] = useState(true);

    const shapes = useMemo(() => {
        const edge = makeEdge();
        return {
            edge,
            main: makeMain(edge),
            strips: Array.from({ length: STRIPS }, (_, i) => makeStrip(edge, i)),
            hand: new Path2D(HAND_PATH)
        };
    }, []);

    const wrapRef = useRef(null);
    const canvasRef = useRef(null);
    const layerRef = useRef(null);
    const imageRef = useRef(null);
    const boxRef = useRef(null);
    const viewRef = useRef(DEFAULT_VIEW);
    const dragRef = useRef(null);
    const framesRef = useRef({});
    const paintRef = useRef(0);
    const doneRef = useRef(false);
    const draggedRef = useRef(false);
    const soundRef = useRef(null);
    const tearTimerRef = useRef(null);
    const sceneRef = useRef({ progress: 0, fly: 0, leftFall: 0, hint: 0, idle: true });

    viewRef.current = view;
    sceneRef.current.idle = idle;

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        const image = imageRef.current;
        const box = boxRef.current;

        if (!canvas || !image || !box) return;

        if (!layerRef.current) layerRef.current = document.createElement('canvas');

        const layer = layerRef.current;
        if (layer.width !== canvas.width || layer.height !== canvas.height) {
            layer.width = canvas.width;
            layer.height = canvas.height;
        }

        const ctx = canvas.getContext('2d');
        const layerCtx = layer.getContext('2d');
        const { progress, fly, leftFall, hint, idle: waiting } = sceneRef.current;
        const { x: viewX, y: viewY, w: viewW } = viewRef.current;
        const scale = (box.width / viewW) * box.dpr;
        const fit = Math.min(W / image.naturalWidth, H / image.naturalHeight);
        const imageW = image.naturalWidth * fit;
        const imageH = image.naturalHeight * fit;
        const imageX = (W - imageW) / 2;
        const imageY = (H - imageH) / 2;

        const reset = (target) => {
            target.setTransform(1, 0, 0, 1, 0, 0);
            target.globalAlpha = 1;
            target.clearRect(0, 0, canvas.width, canvas.height);
            target.setTransform(scale, 0, 0, scale, box.x * box.dpr - viewX * scale, box.y * box.dpr - viewY * scale);
        };

        const paintPart = (target, path) => {
            target.save();
            target.clip(path);
            target.drawImage(image, imageX, imageY, imageW, imageH);
            target.restore();
        };

        reset(ctx);
        reset(layerCtx);

        const hinge = TOP + progress * (BOTTOM - TOP);

        ctx.save();
        if (leftFall > 0) {
            const gravity = leftFall * leftFall;
            ctx.globalAlpha = 1 - clamp((leftFall - 0.9) / 0.1, 0, 1);
            ctx.translate(-gravity * 140, gravity * 1800);
            rotateAt(ctx, -Math.pow(leftFall, 1.6) * 38, LEFT_CENTER_X, LEFT_CENTER_Y);
        }
        paintPart(ctx, shapes.main);

        if (progress > 0) {
            ctx.beginPath();
            shapes.edge.forEach(([x, y]) => {
                if (y <= hinge) ctx.lineTo(x, y);
            });
            ctx.globalAlpha *= 0.85;
            ctx.strokeStyle = '#FFF3DA';
            ctx.lineWidth = 4;
            ctx.lineJoin = 'round';
            ctx.stroke();
        }
        ctx.restore();

        layerCtx.save();
        if (fly > 0) {
            const sway = Math.sin(fly * Math.PI * 2.2);
            layerCtx.translate(sway * 110, fly * fly * 1300);
            rotateAt(layerCtx, sway * 26, STUB_CENTER_X, STUB_CENTER_Y);
        }
        for (let s = STRIPS - 1; s >= 0; s -= 1) {
            const jointY = TOP + s * STRIP_H;
            paintPart(layerCtx, shapes.strips[s]);
            if (s > 0) {
                const angle = 1.8 * progress * clamp((hinge - jointY) / BEND_RANGE, 0, 1);
                rotateAt(layerCtx, angle, lineX(jointY), jointY);
            }
        }
        layerCtx.restore();

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = fly > 0 ? 1 - clamp((fly - 0.85) / 0.15, 0, 1) : 1;
        if (progress > 0.02) {
            ctx.shadowColor = 'rgba(61, 42, 16, 0.45)';
            ctx.shadowBlur = 22 * scale;
            ctx.shadowOffsetY = 8 * scale;
        }
        ctx.drawImage(layer, 0, 0);
        ctx.restore();

        if (waiting) {
            ctx.save();
            ctx.globalAlpha = 0.45;
            ctx.translate(lineX(viewY) + 50 + hint * 190, viewY + 90 + hint * 120);
            ctx.rotate(-28 * DEG);
            ctx.scale(2.8, 2.8);
            ctx.translate(-24, -6);
            ctx.fillStyle = '#FFF3DA';
            ctx.strokeStyle = '#3B2006';
            ctx.lineWidth = 3;
            ctx.lineJoin = 'round';
            ctx.fill(shapes.hand);
            ctx.stroke(shapes.hand);
            ctx.restore();
        }
    }, [shapes]);

    const update = useCallback(
        (values) => {
            Object.assign(sceneRef.current, values);
            if (paintRef.current) return;
            paintRef.current = requestAnimationFrame(() => {
                paintRef.current = 0;
                draw();
            });
        },
        [draw]
    );

    useEffect(() => {
        let active = true;
        const image = new Image();

        image.onload = () => {
            if (!active) return;
            imageRef.current = image;
            setView(findBounds(image));
            update({});
        };
        image.src = src;

        return () => {
            active = false;
        };
    }, [src, update]);

    useLayoutEffect(() => {
        const wrap = wrapRef.current;
        const canvas = canvasRef.current;
        const host = wrap.closest('.entrygate') || wrap;

        const measure = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
            const { x, y } = offsetWithin(wrap, host);
            const width = host.offsetWidth;
            const height = host.offsetHeight;

            boxRef.current = { x, y, width: wrap.offsetWidth, dpr };
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            canvas.style.left = `${-x}px`;
            canvas.style.top = `${-y}px`;
            draw();
        };

        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(wrap);
        observer.observe(host);
        return () => observer.disconnect();
    }, [view, draw]);

    useEffect(() => {
        update({});
        if (!idle || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

        const start = performance.now() + HINT_DELAY_MS;
        let raf;

        const loop = (now) => {
            if (dragRef.current || doneRef.current) return;

            const time = Math.max(0, now - start) % HINT_CYCLE_MS;
            const hint = time < HINT_MOVE_MS ? Math.sin((Math.PI * time) / HINT_MOVE_MS) : 0;

            if (hint !== sceneRef.current.hint) update({ hint, progress: hint * HINT_PEEL });
            raf = requestAnimationFrame(loop);
        };

        raf = requestAnimationFrame(loop);

        return () => cancelAnimationFrame(raf);
    }, [idle, update]);

    useEffect(() => {
        soundRef.current = new Audio(tearSound);
        soundRef.current.loop = false;
        soundRef.current.preload = 'auto';

        return () => {
            if (soundRef.current) {
                soundRef.current.pause();
                soundRef.current = null;
            }
        };
    }, []);

    const playSound = useCallback(() => {
        const audio = soundRef.current;

        if (!audio || !audio.paused || audio.ended) return;

        audio.play().catch((error) => {
            console.error('Unable to play tearing sound:', error);
        });
    }, []);

    const pauseSound = useCallback(() => {
        const audio = soundRef.current;

        if (audio && !audio.paused) {
            audio.pause();
        }
    }, []);

    const stopSound = useCallback(() => {
        const audio = soundRef.current;

        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
    }, []);

    const stop = useCallback(() => {
        Object.values(framesRef.current).forEach((id) => cancelAnimationFrame(id));
    }, []);

    const tween = useCallback(
        (from, to, duration, key, done, easing = ease) => {
            cancelAnimationFrame(framesRef.current[key]);

            const start = performance.now();

            const step = (now) => {
                const k = clamp((now - start) / duration, 0, 1);

                update({ [key]: from + (to - from) * easing(k) });

                if (k < 1) {
                    framesRef.current[key] = requestAnimationFrame(step);
                } else if (done) {
                    done();
                }
            };

            framesRef.current[key] = requestAnimationFrame(step);
        },
        [update]
    );

    const finish = useCallback(() => {
        if (doneRef.current) return;

        doneRef.current = true;
        setIdle(false);
        onGrab?.(true);
        pauseSound();

        tween(sceneRef.current.progress, 1, 200, 'progress', () => {
            stopSound();

            tearTimerRef.current = setTimeout(() => onTear?.(), TEAR_NOTIFY_MS);

            tween(0, 1, FLY_MS, 'fly', null, linear);
            tween(0, 1, LEFT_FALL_MS, 'leftFall', null, linear);
        });
    }, [tween, onGrab, onTear, pauseSound, stopSound]);

    const springBack = useCallback(() => {
        pauseSound();

        tween(sceneRef.current.progress, 0, 450, 'progress', () => {
            onGrab?.(false);
            sceneRef.current.hint = 0;
            setIdle(true);
        });
    }, [tween, onGrab, pauseSound]);

    useEffect(
        () => () => {
            stop();
            stopSound();
            cancelAnimationFrame(paintRef.current);
            paintRef.current = 0;
            clearTimeout(tearTimerRef.current);
        },
        [stop, stopSound]
    );

    const handleDown = (e) => {
        if (doneRef.current || dragRef.current) return;

        stop();
        draggedRef.current = false;

        try {
            wrapRef.current.setPointerCapture(e.pointerId);
        } catch {
            draggedRef.current = false;
        }

        dragRef.current = {
            ...toLocalPoint(e.clientX, e.clientY),
            id: e.pointerId,
            touch: e.pointerType !== 'mouse',
            scale: localRect(wrapRef.current).width / viewRef.current.w,
            start: sceneRef.current.progress,
            moved: false
        };

        setIdle(false);
        setDragging(true);
        onGrab?.(true);
    };

    const handleMove = (e) => {
        const drag = dragRef.current;

        if (!drag || drag.id !== e.pointerId) return;

        const point = toLocalPoint(e.clientX, e.clientY);
        const moveX = point.x - drag.x;
        const moveY = point.y - drag.y;
        const distance = Math.hypot(moveX, moveY);

        if (!drag.moved && distance < (drag.touch ? TOUCH_TAP_SLOP : MOUSE_TAP_SLOP)) return;

        drag.moved = true;
        draggedRef.current = true;
        playSound();

        const directed = moveX * 0.9 + moveY * 0.55;
        const pull = drag.touch ? Math.max(directed, distance * 0.7) : directed;

        update({ progress: clamp(drag.start + pull / drag.scale / PULL_RANGE, 0, 1) });
    };

    const handleUp = (e) => {
        const drag = dragRef.current;

        if (!drag || drag.id !== e.pointerId) return;

        dragRef.current = null;
        setDragging(false);
        pauseSound();

        if (!drag.moved || sceneRef.current.progress > (drag.touch ? TOUCH_TEAR_POINT : TEAR_POINT)) {
            finish();
        } else {
            springBack();
        }
    };

    const handleClick = () => {
        if (!draggedRef.current && !dragRef.current) finish();
    };

    return (
        <div
            ref={wrapRef}
            className={`peel${dragging ? ' is-dragging' : ''}`}
            style={{ aspectRatio: `${view.w} / ${view.h}` }}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
            onClick={handleClick}
            role="button"
            tabIndex={-1}
            aria-label={alt}
        >
            <canvas ref={canvasRef} className="peel-canvas" />
        </div>
    );
};

export default PeelTicket;
