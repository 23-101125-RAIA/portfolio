import * as THREE from 'three';

const SERIF = "'Philosopher', Georgia, serif";
const DISPLAY = "Aestera, 'Philosopher', Georgia, serif";

export const rng = (seed) => {
    let a = seed | 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const mk = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
};

const toTex = (c, repeat = false) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
};

const toBump = (c, repeat = false) => {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
};

export const setRepeat = (t, x, y) => {
    t.map.repeat.set(x, y);
    t.bump.repeat.set(x, y);
};

const speckle = (g, r, size, count, light = '230,214,170', dark = '0,0,0') => {
    for (let i = 0; i < count; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? light : dark},${0.02 + r() * 0.05})`;
        g.fillRect(r() * size, r() * size, 1 + r() * 3, 1 + r() * 3);
    }
};

const streaks = (g, r, size, count, alpha) => {
    for (let i = 0; i < count; i++) {
        const x = r() * size;
        const grad = g.createLinearGradient(0, 0, 0, size);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.55, `rgba(8,10,6,${alpha * (0.4 + r() * 0.6)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(x, 0, 2 + r() * 9, size);
    }
};

export const makeStone = (hue = 38, sat = 16, light = 40, mortar = 'rgba(30,22,10,0.7)') => {
    const S = 512;
    const c = mk(S, S);
    const b = mk(S, S);
    const g = c.getContext('2d');
    const gb = b.getContext('2d');
    const r = rng(7);
    g.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, S, S);
    const rows = 8;
    const rh = S / rows;
    for (let y = 0; y < rows; y++) {
        const off = y % 2 ? 64 : 0;
        for (let x = -128 + off; x < S; x += 128) {
            g.fillStyle = `hsl(${hue + r() * 6}, ${sat + r() * 6}%, ${light + r() * 8}%)`;
            g.fillRect(x, y * rh, 128, rh);
            const sh = g.createLinearGradient(0, y * rh, 0, y * rh + rh);
            sh.addColorStop(0, 'rgba(255,240,200,0.06)');
            sh.addColorStop(1, 'rgba(0,0,0,0.14)');
            g.fillStyle = sh;
            g.fillRect(x, y * rh, 128, rh);
            gb.fillStyle = `rgb(${135 + r() * 25},${135 + r() * 25},${135 + r() * 25})`;
            gb.fillRect(x, y * rh, 128, rh);
            g.strokeStyle = mortar;
            g.lineWidth = 4;
            g.strokeRect(x, y * rh, 128, rh);
            gb.strokeStyle = '#1c1c1c';
            gb.lineWidth = 6;
            gb.strokeRect(x, y * rh, 128, rh);
        }
    }
    streaks(g, r, S, 44, 0.34);
    for (let i = 0; i < 40; i++) {
        const x = r() * S;
        const y = r() * S;
        const rad = 18 + r() * 46;
        const grad = g.createRadialGradient(x, y, 0, x, y, rad);
        grad.addColorStop(0, `rgba(10,14,8,${0.08 + r() * 0.1})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, r, S, 3200);
    speckle(gb, r, S, 3000, '255,255,255', '0,0,0');
    return { map: toTex(c, true), bump: toBump(b, true) };
};

export const makeSlate = () => {
    const S = 256;
    const c = mk(S, S);
    const b = mk(S, S);
    const g = c.getContext('2d');
    const gb = b.getContext('2d');
    const r = rng(15);
    g.fillStyle = '#142a1c';
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, S, S);
    const rows = 12;
    const rh = S / rows;
    const tw = 32;
    for (let y = 0; y < rows; y++) {
        const off = y % 2 ? tw / 2 : 0;
        for (let x = -tw + off; x < S; x += tw) {
            g.fillStyle = `hsl(${138 + r() * 10}, ${24 + r() * 10}%, ${16 + r() * 9}%)`;
            g.beginPath();
            g.moveTo(x, y * rh);
            g.lineTo(x + tw, y * rh);
            g.lineTo(x + tw, y * rh + rh * 0.65);
            g.quadraticCurveTo(x + tw / 2, y * rh + rh * 1.35, x, y * rh + rh * 0.65);
            g.closePath();
            g.fill();
            g.strokeStyle = 'rgba(0,0,0,0.65)';
            g.lineWidth = 1.5;
            g.stroke();
            gb.fillStyle = `rgb(${140 + r() * 30},${140 + r() * 30},${140 + r() * 30})`;
            gb.beginPath();
            gb.moveTo(x, y * rh);
            gb.lineTo(x + tw, y * rh);
            gb.lineTo(x + tw, y * rh + rh * 0.65);
            gb.quadraticCurveTo(x + tw / 2, y * rh + rh * 1.35, x, y * rh + rh * 0.65);
            gb.closePath();
            gb.fill();
            gb.strokeStyle = '#161616';
            gb.lineWidth = 2;
            gb.stroke();
        }
    }
    speckle(g, r, S, 900, '150,190,160');
    return { map: toTex(c, true), bump: toBump(b, true) };
};

export const makePlaster = (seed, h, s, l) => {
    const S = 512;
    const c = mk(S, S);
    const b = mk(S, S);
    const g = c.getContext('2d');
    const gb = b.getContext('2d');
    const r = rng(seed);
    g.fillStyle = `hsl(${h}, ${s}%, ${l}%)`;
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
        const x = r() * S;
        const y = r() * S;
        const rad = 12 + r() * 50;
        const grad = g.createRadialGradient(x, y, 0, x, y, rad);
        const dark = r() > 0.5;
        grad.addColorStop(0, dark ? `rgba(0,0,0,${0.05 + r() * 0.07})` : `rgba(255,240,200,${0.03 + r() * 0.05})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    streaks(g, r, S, 10, 0.16);
    for (let y = 0; y < S; y += 64) {
        g.fillStyle = 'rgba(0,0,0,0.06)';
        g.fillRect(0, y, S, 2);
    }
    speckle(g, r, S, 4500);
    speckle(gb, r, S, 5000, '255,255,255', '0,0,0');
    return { map: toTex(c, true), bump: toBump(b, true) };
};

export const makeCobble = () => {
    const c = mk(512, 512);
    const g = c.getContext('2d');
    const r = rng(21);
    g.fillStyle = '#0c120e';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
        const x = r() * 512;
        const y = r() * 512;
        const rx = 18 + r() * 12;
        const ry = 13 + r() * 8;
        const l = 9 + r() * 7;
        for (let dx = -512; dx <= 512; dx += 512) {
            for (let dy = -512; dy <= 512; dy += 512) {
                if (x + dx + rx < 0 || x + dx - rx > 512 || y + dy + rx < 0 || y + dy - rx > 512) continue;
                g.beginPath();
                g.ellipse(x + dx, y + dy, rx, ry, r() * 0.6, 0, Math.PI * 2);
                g.fillStyle = `hsl(60, 6%, ${l}%)`;
                g.fill();
                g.strokeStyle = 'rgba(0,0,0,0.45)';
                g.lineWidth = 3;
                g.stroke();
            }
        }
    }
    return toTex(c, true);
};

export const makeDoorWood = () => {
    const S = 256;
    const c = mk(S, S);
    const b = mk(S, S);
    const g = c.getContext('2d');
    const gb = b.getContext('2d');
    const r = rng(41);
    g.fillStyle = '#17402d';
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) {
        const x = r() * S;
        g.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '120,170,140'},${0.05 + r() * 0.08})`;
        g.fillRect(x, 0, 1 + r() * 2, S);
        gb.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,255,255'},0.18)`;
        gb.fillRect(x, 0, 1 + r() * 2, S);
    }
    for (let i = 0; i < 30; i++) {
        g.fillStyle = `rgba(70,50,30,${0.08 + r() * 0.1})`;
        g.beginPath();
        g.ellipse(r() * S, r() * S, 4 + r() * 12, 2 + r() * 5, r() * 3, 0, Math.PI * 2);
        g.fill();
    }
    speckle(g, r, S, 900);
    return { map: toTex(c, true), bump: toBump(b, true) };
};

export const makeRoofText = () => {
    const W = 1600;
    const H = 420;
    const c = mk(W, H);
    const g = c.getContext('2d');
    const text = 'Raia\u2019s Portfolio';
    let size = 230;
    g.font = `400 ${size}px ${DISPLAY}`;
    let w = g.measureText(text).width;
    const maxW = 1280;
    if (w > maxW) {
        size *= maxW / w;
        g.font = `400 ${size}px ${DISPLAY}`;
        w = g.measureText(text).width;
    }
    const m = g.measureText(text);
    const asc = m.actualBoundingBoxAscent || size * 0.75;
    const desc = m.actualBoundingBoxDescent || size * 0.25;
    const x = (W - w) / 2;
    const y = (H + asc - desc) / 2;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(255,170,60,0.9)';
    g.fillStyle = '#e9bf63';
    [46, 26, 12].forEach((blur) => {
        g.shadowBlur = blur;
        g.fillText(text, x, y);
    });
    g.shadowBlur = 0;
    g.fillStyle = '#f6d98b';
    g.fillText(text, x, y);
    return toTex(c);
};

export const makeSash = (mode) => {
    const w = 160;
    const h = 300;
    const c = mk(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#9d9a82';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfc8ac';
    g.fillRect(8, 8, w - 16, h - 22);
    const glass = g.createLinearGradient(0, 0, 0, h);
    if (mode === 'warm') {
        glass.addColorStop(0, '#d9b36c');
        glass.addColorStop(1, '#a8743a');
    } else if (mode === 'dim') {
        glass.addColorStop(0, '#5e4a2a');
        glass.addColorStop(1, '#2a2013');
    } else {
        glass.addColorStop(0, '#0e1d18');
        glass.addColorStop(1, '#060e0b');
    }
    g.fillStyle = glass;
    g.fillRect(16, 16, w - 32, h - 38);
    if (mode === 'warm') {
        g.fillStyle = 'rgba(214,201,160,0.55)';
        g.beginPath();
        g.moveTo(16, 16);
        g.lineTo(54, 16);
        g.quadraticCurveTo(40, 110, 50, h - 22);
        g.lineTo(16, h - 22);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(w - 16, 16);
        g.lineTo(w - 54, 16);
        g.quadraticCurveTo(w - 40, 110, w - 50, h - 22);
        g.lineTo(w - 16, h - 22);
        g.closePath();
        g.fill();
    }
    if (mode === 'dark') {
        g.fillStyle = 'rgba(190,215,200,0.08)';
        g.beginPath();
        g.moveTo(24, 24);
        g.lineTo(78, 24);
        g.lineTo(40, h - 30);
        g.lineTo(24, h - 30);
        g.closePath();
        g.fill();
    }
    g.strokeStyle = '#d9d0b4';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w / 2, 16);
    g.lineTo(w / 2, h - 22);
    for (let i = 1; i < 3; i++) {
        const y = 16 + ((h - 38) / 2 / 3) * i;
        g.moveTo(16, y);
        g.lineTo(w - 16, y);
        const y2 = 16 + (h - 38) / 2 + ((h - 38) / 2 / 3) * i;
        g.moveTo(16, y2);
        g.lineTo(w - 16, y2);
    }
    g.stroke();
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(16, 16 + (h - 38) / 2);
    g.lineTo(w - 16, 16 + (h - 38) / 2);
    g.stroke();
    g.fillStyle = '#9a9680';
    g.fillRect(0, h - 14, w, 14);
    return toTex(c);
};

export const makeFan = () => {
    const c = mk(512, 512);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(256, 256, 10, 256, 256, 250);
    grad.addColorStop(0, '#f1e0b2');
    grad.addColorStop(1, '#c9a45e');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(256, 256, 250, Math.PI, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = '#1d1a12';
    g.lineWidth = 7;
    for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        g.beginPath();
        g.moveTo(256, 256);
        g.lineTo(256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250);
        g.stroke();
    }
    [90, 170, 248].forEach((rr) => {
        g.beginPath();
        g.arc(256, 256, rr, Math.PI, 0);
        g.stroke();
    });
    return toTex(c);
};

export const makeBeigeLight = () => {
    const c = mk(256, 256);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 150);
    grad.addColorStop(0, '#fff3da');
    grad.addColorStop(0.5, '#efdbae');
    grad.addColorStop(1, '#d6bb85');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    return toTex(c);
};

export const makeGlow = () => {
    const c = mk(128, 128);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return toTex(c);
};

export const makeSpill = () => {
    const c = mk(256, 512);
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(255,230,170,1)');
    grad.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(90, 0);
    g.lineTo(166, 0);
    g.lineTo(256, 512);
    g.lineTo(0, 512);
    g.closePath();
    g.fill();
    return toTex(c);
};

export const makeBrick = (seed, hue, sat, light) => {
    const S = 256;
    const c = mk(S, S);
    const b = mk(S, S);
    const g = c.getContext('2d');
    const gb = b.getContext('2d');
    const r = rng(seed);
    g.fillStyle = `hsl(${hue}, ${sat}%, ${light - 8}%)`;
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#202020';
    gb.fillRect(0, 0, S, S);
    const rows = 16;
    const rh = S / rows;
    const bw = 64;
    for (let y = 0; y < rows; y++) {
        const off = y % 2 ? bw / 2 : 0;
        for (let x = -bw + off; x < S; x += bw) {
            g.fillStyle = `hsl(${hue + r() * 6}, ${sat + r() * 6}%, ${light + r() * 8}%)`;
            g.fillRect(x + 1.5, y * rh + 1.5, bw - 3, rh - 3);
            gb.fillStyle = `rgb(${130 + r() * 30},${130 + r() * 30},${130 + r() * 30})`;
            gb.fillRect(x + 1.5, y * rh + 1.5, bw - 3, rh - 3);
        }
    }
    speckle(g, r, S, 1400);
    return { map: toTex(c, true), bump: toBump(b, true) };
};

export const makeStreetDoor = () => {
    const w = 128;
    const h = 256;
    const c = mk(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#4a463a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0f1a14';
    g.fillRect(8, 8, w - 16, h - 8);
    g.fillStyle = '#0a1410';
    g.fillRect(16, 16, w - 32, 54);
    g.strokeStyle = '#2a2a22';
    g.lineWidth = 3;
    g.strokeRect(16, 16, w - 32, 54);
    g.beginPath();
    g.moveTo(w / 2, 16);
    g.lineTo(w / 2, 70);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 3;
    g.strokeRect(20, 84, w - 40, 66);
    g.strokeRect(20, 160, w - 40, 84);
    g.fillStyle = '#a8863f';
    g.beginPath();
    g.arc(w - 28, 150, 5, 0, Math.PI * 2);
    g.fill();
    return toTex(c);
};

export const makeRay = () => {
    const c = mk(64, 256);
    const g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(255,255,255,1)');
    v.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in';
    const h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(255,255,255,0)');
    h.addColorStop(0.5, 'rgba(255,255,255,1)');
    h.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = h;
    g.fillRect(0, 0, 64, 256);
    return toTex(c);
};

export const makeStreetWindow = () => {
    const w = 100;
    const h = 170;
    const c = mk(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#2b2b24';
    g.fillRect(0, 0, w, h);
    const glass = g.createLinearGradient(0, 0, 0, h);
    glass.addColorStop(0, '#0b1210');
    glass.addColorStop(1, '#040706');
    g.fillStyle = glass;
    g.fillRect(7, 7, w - 14, h - 14);
    g.strokeStyle = '#1d211c';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w / 2, 7);
    g.lineTo(w / 2, h - 7);
    g.moveTo(7, h * 0.45);
    g.lineTo(w - 7, h * 0.45);
    g.stroke();
    return toTex(c);
};

export const makeShutter = () => {
    const c = mk(64, 256);
    const g = c.getContext('2d');
    g.fillStyle = '#133524';
    g.fillRect(0, 0, 64, 256);
    for (let y = 8; y < 256; y += 12) {
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(6, y, 52, 3);
        g.fillStyle = 'rgba(120,170,140,0.18)';
        g.fillRect(6, y + 3, 52, 2);
    }
    g.strokeStyle = '#0a2216';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 58, 250);
    return toTex(c);
};

export const makeMoon = () => {
    const S = 1024;
    const c = mk(S, S / 2);
    const g = c.getContext('2d');
    const r = rng(77);
    g.fillStyle = '#d8d1b6';
    g.fillRect(0, 0, S, S / 2);
    for (let i = 0; i < 90; i++) {
        const x = r() * S;
        const y = r() * (S / 2);
        const rad = 30 + r() * 90;
        const grad = g.createRadialGradient(x, y, 0, x, y, rad);
        grad.addColorStop(0, r() > 0.5 ? 'rgba(255,250,230,0.10)' : 'rgba(90,86,72,0.10)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const maria = [
        [430, 150, 95], [520, 200, 80], [600, 130, 70], [470, 260, 60], [380, 220, 55],
        [560, 290, 55], [650, 210, 45], [330, 120, 40], [700, 280, 35]
    ];
    maria.forEach(([x, y, rad]) => {
        for (let k = 0; k < 6; k++) {
            const ox = x + (r() - 0.5) * rad * 0.9;
            const oy = y + (r() - 0.5) * rad * 0.7;
            const rr = rad * (0.45 + r() * 0.5);
            const grad = g.createRadialGradient(ox, oy, 0, ox, oy, rr);
            grad.addColorStop(0, 'rgba(96,92,80,0.62)');
            grad.addColorStop(0.7, 'rgba(110,106,92,0.4)');
            grad.addColorStop(1, 'rgba(110,106,92,0)');
            g.fillStyle = grad;
            g.fillRect(ox - rr, oy - rr, rr * 2, rr * 2);
        }
    });
    for (let i = 0; i < 260; i++) {
        const x = r() * S;
        const y = r() * (S / 2);
        const rad = 3 + Math.pow(r(), 2.2) * 24;
        g.beginPath();
        g.arc(x, y, rad, 0, Math.PI * 2);
        g.fillStyle = 'rgba(70,66,56,0.22)';
        g.fill();
        g.beginPath();
        g.arc(x - rad * 0.08, y - rad * 0.08, rad, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(255,250,232,0.32)';
        g.lineWidth = Math.max(1, rad * 0.14);
        g.stroke();
    }
    for (let i = 0; i < 14; i++) {
        const x = r() * S;
        const y = r() * (S / 2);
        const len = 60 + r() * 120;
        const a = r() * Math.PI * 2;
        const grad = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
        grad.addColorStop(0, 'rgba(255,250,230,0.16)');
        grad.addColorStop(1, 'rgba(255,250,230,0)');
        g.strokeStyle = grad;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
    }
    speckle(g, r, S, 9000, '255,250,230', '40,38,30');
    return toTex(c);
};
