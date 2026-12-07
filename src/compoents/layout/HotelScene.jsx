import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import {
    makeBeigeLight,
    makeBrick,
    makeCobble,
    makeDoorWood,
    makeFan,
    makeGlow,
    makeMoon,
    makePlaster,
    makeSash,
    makeSlate,
    makeSpill,
    makeRay,
    makeShutter,
    makeStreetWindow,
    makeRoofText,
    makeStone,
    makeStreetDoor,
    rng,
    setRepeat
} from './hotelTextures';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => v * v * (3 - 2 * v);
const lerp = (a, b, t) => a + (b - a) * t;

const C = {
    green: '#17402d',
    greenDark: '#0f2a1e',
    iron: '#0e2218',
    beige: '#cdc6a8',
    beigeDark: '#8f8a70',
    brass: '#a8863f',
    glow: '#e2b970',
    runner: '#5a1018'
};

const TONES = [
    { hue: 20, sat: 26, light: 25 },
    { hue: 17, sat: 28, light: 22 },
    { hue: 23, sat: 24, light: 27 },
    { hue: 19, sat: 22, light: 24 }
];

const buildTextures = () => ({
    stoneLow: makeStone(40, 18, 40, 'rgba(40,28,12,0.55)'),
    stoneUp: makeStone(150, 18, 26, 'rgba(190,200,170,0.3)'),
    slate: makeSlate(),
    door: makeDoorWood(),
    roofText: makeRoofText(),
    streetDoor: makeStreetDoor(),
    streetWin: makeStreetWindow(),
    shutter: makeShutter(),
    cobble: makeCobble(),
    pave: makePlaster(91, 60, 6, 15),
    brick: makePlaster(110, 20, 20, 20),
    city: TONES.map((t, i) => makeBrick(101 + i, t.hue, t.sat, t.light)),
    winWarm: makeSash('warm'),
    winDim: makeSash('dim'),
    winDark: makeSash('dark'),
    fan: makeFan(),
    light: makeBeigeLight(),
    glow: makeGlow(),
    moon: makeMoon(),
    ray: makeRay(),
    spill: makeSpill()
});

const disposeOne = (v) => {
    if (!v) return;
    if (v.dispose) v.dispose();
    else if (v.map) {
        v.map.dispose();
        v.bump.dispose();
    }
};

const Director = ({ rig, onProgress }) => {
    const { camera, size, pointer } = useThree();
    const look = useMemo(() => new THREE.Vector3(), []);
    const sm = useRef({ x: 0, y: 0 });

    useFrame((state, dt) => {
        const step = Math.min(dt, 0.05);
        rig.door += (rig.doorTarget - rig.door) * (1 - Math.exp(-step * 3));
        sm.current.x += (pointer.x - sm.current.x) * (1 - Math.exp(-step * 2));
        sm.current.y += (pointer.y - sm.current.y) * (1 - Math.exp(-step * 2));

        const aspect = size.width / size.height;
        const bump = Math.max(0, 1 - aspect) * 30;
        const t = state.clock.elapsedTime;
        const e1 = smooth(clamp(rig.door / 0.5));
        const move = smooth(clamp((rig.door - 0.62) / 0.33));
        const idle = 1 - e1;

        let px = (Math.sin(t * 0.15) * 0.8 + sm.current.x * 1.2) * idle;
        const py = lerp(3.8, 1.75, e1) + sm.current.y * 0.3 * idle;
        let pz = lerp(31 + bump, 9 + bump * 0.15, e1);
        const lx = sm.current.x * 0.6 * idle;
        let ly = lerp(6.2, 3.0, e1);
        let lz = 0;

        px += Math.sin(t * 0.6) * 0.03 * e1;
        pz = lerp(pz, -0.2, move);
        ly = lerp(ly, 2.8, move);
        lz = lerp(lz, -10, move);

        const f = smooth(clamp(rig.fly));
        const fl = f;
        const fx = px * (1 - move) * f - Math.sin(f * Math.PI) * 9;
        const fy = lerp(130, py, f);
        const fz = lerp(105 + bump, pz, f);
        camera.position.set(fx, fy, fz);
        look.set(lerp(-20, lx * (1 - move), fl), lerp(112, ly, fl), lerp(-150, lz, fl));
        camera.lookAt(look);

        const fov = 46 + 8 * move + (1 - f) * 10;
        if (Math.abs(camera.fov - fov) > 0.01) {
            camera.fov = fov;
            camera.updateProjectionMatrix();
        }
        onProgress(rig.door);
    });

    return null;
};

const SkyDome = () => {
    const mat = useMemo(
        () =>
            new THREE.ShaderMaterial({
                side: THREE.BackSide,
                depthWrite: false,
                fog: false,
                uniforms: {
                    top: { value: new THREE.Vector3(0.02, 0.045, 0.04) },
                    mid: { value: new THREE.Vector3(0.04, 0.1, 0.08) },
                    bottom: { value: new THREE.Vector3(0.078, 0.169, 0.129) }
                },
                vertexShader:
                    'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader:
                    'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying float vY; void main(){ float t = clamp(vY, 0.0, 1.0); vec3 c = mix(bottom, mid, smoothstep(0.0, 0.25, t)); c = mix(c, top, smoothstep(0.2, 0.9, t)); gl_FragColor = vec4(c, 1.0); }'
            }),
        []
    );
    useEffect(() => () => mat.dispose(), [mat]);
    return (
        <mesh material={mat} renderOrder={-10}>
            <sphereGeometry args={[250, 24, 16]} />
        </mesh>
    );
};

const Stars = () => {
    const geo = useMemo(() => {
        const r = rng(5);
        const pos = new Float32Array(420 * 3);
        for (let i = 0; i < 420; i++) {
            const a = r() * Math.PI * 2;
            const y = 0.2 + r() * 0.8;
            const rad = Math.sqrt(1 - y * y);
            pos[i * 3] = Math.cos(a) * rad * 220;
            pos[i * 3 + 1] = y * 220;
            pos[i * 3 + 2] = Math.sin(a) * rad * 220;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        return g;
    }, []);
    useEffect(() => () => geo.dispose(), [geo]);
    return (
        <points geometry={geo}>
            <pointsMaterial color="#e6dcc0" size={1.5} sizeAttenuation={false} transparent opacity={0.55} depthWrite={false} fog={false} />
        </points>
    );
};

const Moon = ({ tex }) => (
    <group position={[-52, 88, -130]}>
        <mesh rotation={[0.12, -Math.PI / 2, 0.1]}>
            <sphereGeometry args={[15, 64, 48]} />
            <meshBasicMaterial map={tex.moon} color="#efe9d2" toneMapped={false} fog={false} />
        </mesh>
        <sprite scale={[70, 70, 1]}>
            <spriteMaterial map={tex.glow} color="#d9d6bd" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </sprite>
        <sprite scale={[148, 148, 1]}>
            <spriteMaterial map={tex.glow} color="#bfc7b0" transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </sprite>
    </group>
);

const scaleBoxUV = (geo, w, h, d, k) => {
    const uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) {
        const su = f < 2 ? d : w;
        const sv = f < 2 ? h : f < 4 ? d : h;
        for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * su * k, uv.getY(i) * sv * k);
    }
    uv.needsUpdate = true;
};

const faceSpec = (b) => {
    const [px, , pz] = b.pos;
    const [sx, , sz] = b.size;
    if (b.face === 0) return { n: [1, 0], along: [0, 1], rot: Math.PI / 2, origin: [px + sx / 2, pz], len: sz };
    if (b.face === 1) return { n: [-1, 0], along: [0, 1], rot: -Math.PI / 2, origin: [px - sx / 2, pz], len: sz };
    return { n: [0, 1], along: [1, 0], rot: 0, origin: [px, pz + sz / 2], len: sx };
};

const StreetDetails = ({ blocks, tex }) => {
    const refs = { glass: useRef(null), door: useRef(null) };
    const data = useMemo(() => {
        const out = { glass: [], door: [] };
        blocks.forEach((b) => {
            if (b.face < 0) return;
            const sp = faceSpec(b);
            const sy = b.size[1];
            const put = (list, y) =>
                list.push({
                    x: sp.origin[0] + sp.n[0] * 0.04,
                    y,
                    z: sp.origin[1] + sp.n[1] * 0.04,
                    rot: sp.rot
                });
            if (b.seed % 3 === 0) put(out.door, 0.14 + 1.35);
            else put(out.glass, 2.4);
            if (b.seed % 4 !== 0) {
                for (let y = 6.6; y + 1 < sy - 1; y += 7) put(out.glass, y);
            }
        });
        return out;
    }, [blocks]);

    useLayoutEffect(() => {
        const d = new THREE.Object3D();
        Object.keys(refs).forEach((k) => {
            const m = refs[k].current;
            if (!m) return;
            data[k].forEach((it, i) => {
                d.position.set(it.x, it.y, it.z);
                d.rotation.set(0, it.rot, 0);
                d.updateMatrix();
                m.setMatrixAt(i, d.matrix);
            });
            m.instanceMatrix.needsUpdate = true;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data]);

    return (
        <group>
            <instancedMesh ref={refs.glass} args={[undefined, undefined, Math.max(1, data.glass.length)]} frustumCulled={false}>
                <planeGeometry args={[1.0, 1.7]} />
                <meshBasicMaterial map={tex.streetWin} color="#8f8f86" />
            </instancedMesh>
            <instancedMesh ref={refs.door} args={[undefined, undefined, Math.max(1, data.door.length)]} frustumCulled={false}>
                <planeGeometry args={[1.3, 2.7]} />
                <meshBasicMaterial map={tex.streetDoor} color="#8f8f86" />
            </instancedMesh>
        </group>
    );
};

const City = ({ tex }) => {
    const blocks = useMemo(() => {
        const r = rng(11);
        const list = [];
        let seed = 300;
        [-1, 1].forEach((s) => {
            for (let i = 0; i < 11; i++) {
                const inner = 9 + r() * 0.9;
                const h = 11 + r() * 10;
                list.push({
                    key: `s${s}-${i}`,
                    pos: [s * (inner + 5), h / 2, 4 + i * 7.5 + 3.75],
                    size: [10, h, 7.5],
                    tone: Math.floor(r() * 4),
                    face: s > 0 ? 1 : 0,
                    cornice: true,
                    seed: seed++
                });
            }
            const fh = s < 0 ? 9.5 : 10.4;
            list.push({ key: `f${s}`, pos: [s * 12, fh / 2, -6], size: [10, fh, 12], tone: s < 0 ? 1 : 0, face: -1, cornice: true, seed: seed++ });
        });
        return list;
    }, []);

    const geos = useMemo(
        () =>
            blocks.map((b) => {
                const g = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
                scaleBoxUV(g, b.size[0], b.size[1], b.size[2], 0.25);
                return g;
            }),
        [blocks]
    );
    const mats = useMemo(
        () => tex.city.map((t) => new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 1.5, color: '#b4b4b0', roughness: 0.95 })),
        [tex]
    );
    const corniceMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5d5846', roughness: 0.9 }), []);

    useEffect(
        () => () => {
            geos.forEach((g) => g.dispose());
            mats.forEach((m) => m.dispose());
            corniceMat.dispose();
        },
        [geos, mats, corniceMat]
    );

    return (
        <group>
            {blocks.map((b, i) => (
                <group key={b.key}>
                    <mesh position={b.pos} geometry={geos[i]} material={mats[b.tone]} />
                    {b.cornice && (
                        <mesh position={[b.pos[0], b.pos[1] + b.size[1] / 2 - 0.1, b.pos[2]]} material={corniceMat}>
                            <boxGeometry args={[b.size[0] + 0.5, 0.45, b.size[2] + 0.3]} />
                        </mesh>
                    )}
                </group>
            ))}
            <StreetDetails blocks={blocks} tex={tex} />
        </group>
    );
};

const SILHOUETTE = '#030a07';

const Egypt = () => {
    const sphinx = useMemo(() => {
        const sh = new THREE.Shape();
        const pts = [
            [0, 0], [0, 2.6], [1.4, 4.0], [4, 4.5], [8.5, 4.5], [10.4, 5.0], [10.8, 6.6], [11.4, 8.2],
            [12.4, 9.0], [14.0, 9.0], [14.9, 8.2], [15.0, 6.8], [14.7, 5.6], [15.3, 4.6], [15.0, 3.4],
            [19.5, 2.4], [19.5, 0]
        ];
        sh.moveTo(pts[0][0], pts[0][1]);
        pts.slice(1).forEach(([x, y]) => sh.lineTo(x, y));
        sh.closePath();
        return new THREE.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false });
    }, []);
    const tower = useMemo(() => {
        const prof = [
            [3.4, 0], [3.0, 4], [2.4, 12], [1.8, 22], [1.4, 34], [1.3, 42], [1.6, 44.5], [3.2, 46],
            [3.4, 49], [2.4, 51], [1.7, 53], [1.2, 54], [0.35, 55], [0.15, 66]
        ].map(([r, y]) => new THREE.Vector2(r, y));
        return new THREE.LatheGeometry(prof, 14);
    }, []);
    const dunes = useMemo(() => {
        const sh = new THREE.Shape();
        sh.moveTo(-320, 0);
        for (let x = -320; x <= 320; x += 6) {
            const y = 1.6 + Math.sin(x * 0.03) * 1.0 + Math.sin(x * 0.085 + 1.3) * 0.5;
            sh.lineTo(x, y);
        }
        sh.lineTo(320, 0);
        sh.closePath();
        return new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false });
    }, []);
    useEffect(
        () => () => {
            sphinx.dispose();
            tower.dispose();
            dunes.dispose();
        },
        [sphinx, tower, dunes]
    );
    const pyramids = [
        { x: -22, z: -200, side: 78, h: 50 },
        { x: 52, z: -186, side: 68, h: 44 },
        { x: -72, z: -178, side: 36, h: 23 },
        { x: 98, z: -178, side: 16, h: 10 },
        { x: 117, z: -178, side: 14, h: 9 },
        { x: -92, z: -178, side: 14, h: 9 },
        { x: -190, z: -215, side: 70, h: 45 },
        { x: 200, z: -220, side: 70, h: 45 }
    ];
    return (
        <group>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -210]}>
                <planeGeometry args={[800, 120]} />
                <meshBasicMaterial color="#08150f" fog={false} />
            </mesh>
            {pyramids.map((p) => (
                <mesh key={p.x} position={[p.x, p.h / 2, p.z]} rotation={[0, Math.PI / 4, 0]}>
                    <coneGeometry args={[p.side / Math.SQRT2, p.h, 4, 1]} />
                    <meshBasicMaterial color={p.z < -190 ? '#0d2119' : '#0a1a14'} fog={false} />
                </mesh>
            ))}
            <mesh geometry={sphinx} position={[-124, 0, -160]} scale={[2.3, 2.3, 2.3]}>
                <meshBasicMaterial color={SILHOUETTE} fog={false} />
            </mesh>
            <mesh geometry={tower} position={[-170, 0, -170]}>
                <meshBasicMaterial color="#071410" fog={false} />
            </mesh>
            <mesh geometry={dunes} position={[0, 0, -152]}>
                <meshBasicMaterial color={SILHOUETTE} fog={false} />
            </mesh>
        </group>
    );
};

const Street = ({ tex }) => {
    useMemo(() => {
        tex.cobble.repeat.set(60, 60);
        setRepeat(tex.pave, 3, 20);
        return null;
    }, [tex]);
    return (
        <group>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[300, 300]} />
                <meshStandardMaterial map={tex.cobble} color="#9aa59a" roughness={0.6} metalness={0.05} />
            </mesh>
            {[-1, 1].map((s) => (
                <group key={s}>
                    <mesh position={[s * 6.95, 0.07, 53]}>
                        <boxGeometry args={[6.8, 0.14, 100]} />
                        <meshStandardMaterial map={tex.pave.map} bumpMap={tex.pave.bump} bumpScale={1.5} roughness={0.9} />
                    </mesh>
                    <mesh position={[s * 3.55, 0.08, 53]}>
                        <boxGeometry args={[0.2, 0.16, 100]} />
                        <meshStandardMaterial color="#6a6450" roughness={0.9} />
                    </mesh>
                </group>
            ))}
            <group position={[0, 0.03, 11.6]}>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[2.6, 19.2]} />
                    <meshStandardMaterial color={C.runner} roughness={0.95} />
                </mesh>
                {[-1, 1].map((s) => (
                    <mesh key={s} position={[s * 1.36, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <planeGeometry args={[0.07, 19.2]} />
                        <meshStandardMaterial color={C.brass} metalness={0.5} roughness={0.5} />
                    </mesh>
                ))}
            </group>
        </group>
    );
};

const ironMat = { color: C.iron, metalness: 0.5, roughness: 0.5 };
const brassMat = { color: C.brass, metalness: 0.7, roughness: 0.4 };

const RAY_TILT = [0.3, 0.5, 0.22, 0.42, 0.36];

const Rays = ({ tex, phase }) => {
    const group = useRef(null);
    const tilts = useRef([]);
    useFrame((state) => {
        const t = state.clock.elapsedTime;
        if (group.current) group.current.rotation.y = phase + t * 0.05;
        tilts.current.forEach((m, i) => {
            if (m) m.rotation.z = RAY_TILT[i] + Math.sin(t * 0.18 + i * 1.3 + phase) * 0.07;
        });
    });
    return (
        <group ref={group} position={[0, 6.2, 0]}>
            {RAY_TILT.map((tilt, i) => (
                <group key={i} rotation={[0, (i / RAY_TILT.length) * Math.PI * 2, 0]}>
                    <group
                        ref={(el) => {
                            tilts.current[i] = el;
                        }}
                        rotation={[0, 0, tilt]}
                    >
                        <mesh position={[0, -3.6, 0]}>
                            <planeGeometry args={[1.5, 7.2]} />
                            <meshBasicMaterial
                                map={tex.ray}
                                color="#e0a85a"
                                transparent
                                opacity={0.11}
                                blending={THREE.AdditiveBlending}
                                depthWrite={false}
                                side={THREE.DoubleSide}
                            />
                        </mesh>
                    </group>
                </group>
            ))}
        </group>
    );
};

const Lamp = ({ position, tex, light, phase = 0 }) => (
    <group position={position}>
        <mesh position={[0, 0.3, 0]}>
            <boxGeometry args={[0.6, 0.6, 0.6]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.15, 0.34, 1.0, 12]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <mesh position={[0, 3.4, 0]}>
            <cylinderGeometry args={[0.08, 0.12, 4.4, 12]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        {[1.7, 3.1, 5.55].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
                <cylinderGeometry args={[0.19, 0.19, 0.12, 12]} />
                <meshStandardMaterial {...brassMat} />
            </mesh>
        ))}
        <mesh position={[0, 5.0, 0]}>
            <boxGeometry args={[0.9, 0.06, 0.06]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <mesh position={[0, 5.72, 0]}>
            <cylinderGeometry args={[0.3, 0.2, 0.14, 4]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <mesh position={[0, 6.25, 0]} rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.42, 0.3, 0.95, 4]} />
            <meshBasicMaterial color="#d9a95c" toneMapped={false} />
        </mesh>
        <mesh position={[0, 6.95, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.56, 0.5, 4]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <mesh position={[0, 7.3, 0]}>
            <sphereGeometry args={[0.08, 10, 8]} />
            <meshStandardMaterial {...brassMat} />
        </mesh>
        <sprite position={[0, 6.25, 0]} scale={[3.4, 3.4, 1]}>
            <spriteMaterial map={tex.glow} color="#e0a85a" transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[4.5, 32]} />
            <meshBasicMaterial map={tex.glow} color="#e0a85a" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <Rays tex={tex} phase={phase} />
        {light && <pointLight position={[0, 6.2, 0]} intensity={32} distance={22} decay={2} color="#f0c690" />}
    </group>
);

const Lamps = ({ tex }) => (
    <group>
        {[8, 20, 32].flatMap((z, i) =>
            [-4.6, 4.6].map((x) => <Lamp key={`${x}-${z}`} position={[x, 0.14, z]} tex={tex} light={i < 2} phase={i * 1.7 + (x > 0 ? 2.1 : 0)} />)
        )}
    </group>
);

const WallLantern = ({ position, tex }) => (
    <group position={position}>
        <mesh position={[0, 0.45, -0.1]}>
            <boxGeometry args={[0.07, 0.45, 0.2]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <mesh position={[0, 0, 0.12]} rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.2, 0.14, 0.5, 4]} />
            <meshBasicMaterial color="#d9a95c" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.34, 0.12]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.26, 0.22, 4]} />
            <meshStandardMaterial {...ironMat} />
        </mesh>
        <sprite position={[0, 0, 0.2]} scale={[1.8, 1.8, 1]}>
            <spriteMaterial map={tex.glow} color="#e0a85a" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
    </group>
);

const WINDOWS = [
    { x: -4.4, y: 2.5, w: 1.3, h: 2.5, mode: 'dim', shutters: true },
    { x: 4.4, y: 2.5, w: 1.3, h: 2.5, mode: 'warm', shutters: true },
    { x: -4.4, y: 8.3, w: 1.4, h: 2.3, mode: 'dark', shutters: true, pediment: true },
    { x: 0, y: 8.3, w: 1.5, h: 2.5, mode: 'warm', balcony: true, pediment: true },
    { x: 4.4, y: 8.3, w: 1.4, h: 2.3, mode: 'dim', shutters: true, pediment: true }
];

const QUOINS = Array.from({ length: 12 }, (_, i) => ({ y: 0.9 + i * 0.9, w: i % 2 ? 0.55 : 0.9 }));

const RaisedPanel = ({ x, y, w, h, mat }) => (
    <group position={[x, y, 0]}>
        <mesh>
            <boxGeometry args={[w, h, 0.03]} />
            <meshStandardMaterial color="#0d2619" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.03]} material={mat}>
            <boxGeometry args={[w - 0.14, h - 0.14, 0.04]} />
        </mesh>
    </group>
);

const DoorLeaf = ({ dir, mat }) => (
    <group>
        <mesh position={[dir * 0.7, 1.6, 0]} material={mat}>
            <boxGeometry args={[1.4, 3.2, 0.14]} />
        </mesh>
        {[1, -1].map((side) => (
            <group key={side} position={[0, 0, side * 0.075]} scale={[1, 1, side]}>
                <RaisedPanel x={dir * 0.7} y={0.8} w={1.0} h={1.1} mat={mat} />
                <mesh position={[dir * 0.7, 2.28, 0]}>
                    <planeGeometry args={[0.96, 1.2]} />
                    <meshBasicMaterial color="#c9ae72" toneMapped={false} />
                </mesh>
                {[[0, 0.62, 0.96, 0.07], [0, -0.62, 0.96, 0.07], [-0.5, 0, 0.07, 1.3], [0.5, 0, 0.07, 1.3], [0, 0, 0.04, 1.2]].map(([ox, oy, bw, bh], i) => (
                    <mesh key={i} position={[dir * 0.7 + ox, 2.28 + oy, 0.02]} material={mat}>
                        <boxGeometry args={[bw, bh, 0.04]} />
                    </mesh>
                ))}
                <mesh position={[dir * 0.7, 2.28, 0.03]}>
                    <boxGeometry args={[0.96, 0.04, 0.02]} />
                    <meshStandardMaterial color="#d9d0b4" roughness={0.6} />
                </mesh>
                <mesh position={[dir * 1.2, 1.5, 0.05]}>
                    <boxGeometry args={[0.1, 0.5, 0.02]} />
                    <meshStandardMaterial {...brassMat} />
                </mesh>
                <mesh position={[dir * 1.2, 1.5, 0.1]}>
                    <sphereGeometry args={[0.065, 12, 10]} />
                    <meshStandardMaterial {...brassMat} />
                </mesh>
                <mesh position={[dir * 0.7, 0.16, 0.05]}>
                    <boxGeometry args={[1.2, 0.26, 0.02]} />
                    <meshStandardMaterial {...brassMat} />
                </mesh>
            </group>
        ))}
    </group>
);

const Dentils = () => {
    const ref = useRef(null);
    const xs = useMemo(() => Array.from({ length: 34 }, (_, i) => -6.6 + i * 0.4), []);
    useLayoutEffect(() => {
        const d = new THREE.Object3D();
        xs.forEach((x, i) => {
            d.position.set(x, 10.5, 0.75);
            d.updateMatrix();
            ref.current.setMatrixAt(i, d.matrix);
        });
        ref.current.instanceMatrix.needsUpdate = true;
    }, [xs]);
    return (
        <instancedMesh ref={ref} args={[undefined, undefined, xs.length]} frustumCulled={false}>
            <boxGeometry args={[0.22, 0.22, 0.24]} />
            <meshStandardMaterial color={C.beige} roughness={0.9} />
        </instancedMesh>
    );
};

const Cresting = () => {
    const ref = useRef(null);
    const xs = useMemo(() => Array.from({ length: 18 }, (_, i) => -6.8 + i * 0.8), []);
    useLayoutEffect(() => {
        const d = new THREE.Object3D();
        xs.forEach((x, i) => {
            d.position.set(x, 14.48, -1.5);
            d.updateMatrix();
            ref.current.setMatrixAt(i, d.matrix);
        });
        ref.current.instanceMatrix.needsUpdate = true;
    }, [xs]);
    return (
        <group>
            <instancedMesh ref={ref} args={[undefined, undefined, xs.length]} frustumCulled={false}>
                <boxGeometry args={[0.05, 0.56, 0.05]} />
                <meshStandardMaterial {...ironMat} />
            </instancedMesh>
            <mesh position={[0, 14.7, -1.5]}>
                <boxGeometry args={[14, 0.05, 0.05]} />
                <meshStandardMaterial {...ironMat} />
            </mesh>
        </group>
    );
};

const Hotel = ({ rig, tex }) => {
    const leftRef = useRef(null);
    const rightRef = useRef(null);
    const innerLight = useRef(null);
    const doorLight = useRef(null);
    const spillMat = useRef(null);
    const lightMat = useRef(null);

    const upperGeo = useMemo(() => {
        const shape = new THREE.Shape();
        shape.moveTo(-7, 5.5);
        shape.lineTo(7, 5.5);
        shape.lineTo(7, 11);
        shape.lineTo(-7, 11);
        shape.closePath();
        return new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false });
    }, []);

    const facadeGeo = useMemo(() => {
        const shape = new THREE.Shape();
        shape.moveTo(-7, -0.5);
        shape.lineTo(7, -0.5);
        shape.lineTo(7, 5.5);
        shape.lineTo(-7, 5.5);
        shape.closePath();
        const hole = new THREE.Path();
        hole.moveTo(-1.4, 0);
        hole.lineTo(-1.4, 3.2);
        hole.absarc(0, 3.2, 1.4, Math.PI, 0, true);
        hole.lineTo(1.4, 0);
        hole.closePath();
        shape.holes.push(hole);
        return new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false });
    }, []);

    const pedGeo = useMemo(() => {
        const shape = new THREE.Shape();
        shape.moveTo(-0.5, 0);
        shape.lineTo(0.5, 0);
        shape.lineTo(0, 0.42);
        shape.closePath();
        return new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
    }, []);

    const roofGeo = useMemo(() => {
        const shape = new THREE.Shape();
        shape.moveTo(0.5, 0);
        shape.lineTo(-7.7, 0);
        shape.lineTo(-6.4, 2.9);
        shape.lineTo(-1.4, 2.9);
        shape.closePath();
        return new THREE.ExtrudeGeometry(shape, { depth: 15, bevelEnabled: false });
    }, []);

    useEffect(() => {
        setRepeat(tex.stoneLow, 0.25, 0.25);
        setRepeat(tex.stoneUp, 0.25, 0.25);
        setRepeat(tex.slate, 0.5, 0.5);
        setRepeat(tex.brick, 1, 1);
        return () => {
            facadeGeo.dispose();
            upperGeo.dispose();
            pedGeo.dispose();
            roofGeo.dispose();
        };
    }, [tex, facadeGeo, upperGeo, pedGeo, roofGeo]);

    const mats = useMemo(
        () => ({
            door: new THREE.MeshStandardMaterial({ map: tex.door.map, bumpMap: tex.door.bump, bumpScale: 2, roughness: 0.6 }),
            warm: new THREE.MeshBasicMaterial({ map: tex.winWarm, color: '#cfc4a8' }),
            dim: new THREE.MeshBasicMaterial({ map: tex.winDim, color: '#cfc4a8' }),
            dark: new THREE.MeshBasicMaterial({ map: tex.winDark, color: '#cfc4a8' })
        }),
        [tex]
    );
    useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

    useFrame(() => {
        const d = rig.door;
        const open = smooth(clamp((d - 0.5) / 0.18));
        const reveal = smooth(clamp((d - 0.55) / 0.35));
        if (leftRef.current) leftRef.current.rotation.y = open * 1.75;
        if (rightRef.current) rightRef.current.rotation.y = -open * 1.75;
        if (innerLight.current) innerLight.current.intensity = 10 + 90 * reveal;
        if (doorLight.current) doorLight.current.intensity = 45 + 40 * open;
        if (spillMat.current) spillMat.current.opacity = 0.55 * reveal;
        if (lightMat.current) {
            const k = 0.5 + 0.5 * reveal;
            lightMat.current.color.setRGB(k, k, k);
        }
    });

    const lowProps = { map: tex.stoneLow.map, bumpMap: tex.stoneLow.bump, bumpScale: 3, roughness: 0.9 };
    const upProps = { map: tex.stoneUp.map, bumpMap: tex.stoneUp.bump, bumpScale: 3, roughness: 0.9 };

    return (
        <group>
            <mesh geometry={facadeGeo} position={[0, 0, -0.8]}>
                <meshStandardMaterial {...lowProps} />
            </mesh>
            <mesh geometry={upperGeo} position={[0, 0, -0.8]}>
                <meshStandardMaterial {...upProps} />
            </mesh>

            {[-1, 1].flatMap((s) =>
                QUOINS.map((q) => (
                    <mesh key={`${s}${q.y}`} position={[s * (7 - q.w / 2), q.y, 0.1]}>
                        <boxGeometry args={[q.w, 0.86, 0.22]} />
                        <meshStandardMaterial color="#a69772" roughness={0.9} />
                    </mesh>
                ))
            )}
            <mesh position={[0, 0.3, 0.12]}>
                <boxGeometry args={[14.2, 0.6, 0.3]} />
                <meshStandardMaterial color={C.beigeDark} roughness={0.9} />
            </mesh>
            {[5.5].map((y) => (
                <mesh key={y} position={[0, y, 0.16]}>
                    <boxGeometry args={[14.2, 0.3, 0.38]} />
                    <meshStandardMaterial color={C.beige} roughness={0.9} />
                </mesh>
            ))}
            <mesh position={[0, 11, 0.4]}>
                <boxGeometry args={[14.8, 0.6, 1.3]} />
                <meshStandardMaterial color={C.beige} roughness={0.9} />
            </mesh>
            <mesh position={[0, 10.62, 0.18]}>
                <boxGeometry args={[14.4, 0.2, 0.3]} />
                <meshStandardMaterial color={C.beigeDark} roughness={0.9} />
            </mesh>

            <mesh position={[0, 3.2, -0.25]}>
                <circleGeometry args={[1.38, 48, 0, Math.PI]} />
                <meshBasicMaterial map={tex.fan} color="#bfb594" toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 3.2, 0.03]}>
                <torusGeometry args={[1.55, 0.14, 8, 40, Math.PI]} />
                <meshStandardMaterial color={C.beige} roughness={0.9} />
            </mesh>
            <mesh position={[0, 4.82, 0.1]}>
                <boxGeometry args={[0.36, 0.4, 0.3]} />
                <meshStandardMaterial color={C.beige} roughness={0.9} />
            </mesh>
            {[-1, 1].map((s) => (
                <mesh key={s} position={[s * 1.55, 1.6, 0.05]}>
                    <boxGeometry args={[0.28, 3.2, 0.26]} />
                    <meshStandardMaterial color={C.beige} roughness={0.9} />
                </mesh>
            ))}

            {[-1, 1].map((s) => (
                <group key={s} position={[s * 2.3, 0, 1.5]}>
                    <mesh position={[0, 0.17, 0]}>
                        <boxGeometry args={[0.72, 0.34, 0.72]} />
                        <meshStandardMaterial color={C.beigeDark} roughness={0.9} />
                    </mesh>
                    <mesh position={[0, 2.3, 0]}>
                        <cylinderGeometry args={[0.24, 0.27, 3.9, 20]} />
                        <meshStandardMaterial color={C.beige} roughness={0.85} />
                    </mesh>
                    <mesh position={[0, 4.4, 0]}>
                        <boxGeometry args={[0.74, 0.3, 0.74]} />
                        <meshStandardMaterial color={C.beigeDark} roughness={0.9} />
                    </mesh>
                </group>
            ))}
            <mesh position={[0, 4.95, 0.9]}>
                <boxGeometry args={[5.8, 0.5, 2.3]} />
                <meshStandardMaterial color={C.beige} roughness={0.9} />
            </mesh>
            <mesh position={[0, 5.27, 0.9]}>
                <boxGeometry args={[6.1, 0.14, 2.6]} />
                <meshStandardMaterial color={C.beigeDark} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.06, 1.0]}>
                <boxGeometry args={[4.8, 0.12, 2.0]} />
                <meshStandardMaterial color={C.beigeDark} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.126, 1.0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[2.6, 2.0]} />
                <meshStandardMaterial color={C.runner} roughness={0.95} />
            </mesh>

            <group ref={leftRef} position={[-1.4, 0, -0.3]}>
                <DoorLeaf dir={1} mat={mats.door} />
            </group>
            <group ref={rightRef} position={[1.4, 0, -0.3]}>
                <DoorLeaf dir={-1} mat={mats.door} />
            </group>

            <WallLantern position={[-2.0, 3.4, 0.2]} tex={tex} />
            <WallLantern position={[2.0, 3.4, 0.2]} tex={tex} />

            {WINDOWS.map((w, i) => (
                <group key={i} position={[w.x, w.y, 0.04]}>
                    <mesh material={mats[w.mode]}>
                        <planeGeometry args={[w.w, w.h]} />
                    </mesh>
                    <mesh position={[0, w.h / 2 + 0.1, 0.12]}>
                        <boxGeometry args={[w.w + 0.55, 0.22, 0.3]} />
                        <meshStandardMaterial color={C.beige} roughness={0.9} />
                    </mesh>
                    <mesh position={[0, -w.h / 2 - 0.03, 0.14]}>
                        <boxGeometry args={[w.w + 0.45, 0.14, 0.34]} />
                        <meshStandardMaterial color={C.beige} roughness={0.9} />
                    </mesh>
                    {w.pediment && (
                        <mesh geometry={pedGeo} position={[0, w.h / 2 + 0.21, 0.02]} scale={[w.w + 0.8, 1, 1]}>
                            <meshStandardMaterial color={C.beige} roughness={0.9} />
                        </mesh>
                    )}
                    {w.shutters &&
                        [-1, 1].map((sx) => (
                            <mesh key={sx} position={[sx * (w.w / 2 + 0.34), 0, 0.08]}>
                                <boxGeometry args={[0.5, w.h, 0.06]} />
                                <meshStandardMaterial map={tex.shutter} roughness={0.7} />
                            </mesh>
                        ))}
                    {w.balcony && (
                        <>
                            <mesh position={[0, -w.h / 2 - 0.12, 0.45]}>
                                <boxGeometry args={[w.w + 0.9, 0.12, 0.8]} />
                                <meshStandardMaterial color={C.beige} roughness={0.9} />
                            </mesh>
                            <mesh position={[0, -w.h / 2 + 0.38, 0.82]}>
                                <boxGeometry args={[w.w + 0.9, 0.06, 0.05]} />
                                <meshStandardMaterial {...ironMat} />
                            </mesh>
                            {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((px) => (
                                <mesh key={px} position={[px, -w.h / 2 + 0.16, 0.82]}>
                                    <boxGeometry args={[0.04, 0.5, 0.04]} />
                                    <meshStandardMaterial {...ironMat} />
                                </mesh>
                            ))}
                        </>
                    )}
                </group>
            ))}

            <mesh geometry={roofGeo} position={[7.5, 11.3, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <meshStandardMaterial map={tex.slate.map} bumpMap={tex.slate.bump} bumpScale={2} roughness={0.55} metalness={0.15} />
            </mesh>
            {[-4.4, 0, 4.4].map((x, i) => (
                <group key={x} position={[x, 11.3, 0]}>
                    <mesh position={[0, 1.4, -0.1]}>
                        <boxGeometry args={[1.4, 1.5, 1.2]} />
                        <meshStandardMaterial color={C.beige} roughness={0.9} />
                    </mesh>
                    <mesh position={[0, 1.4, 0.51]} material={mats[i === 1 ? 'warm' : 'dark']}>
                        <planeGeometry args={[0.85, 1.15]} />
                    </mesh>
                    <mesh position={[0, 2.5, -0.1]} rotation={[0, Math.PI / 4, 0]}>
                        <coneGeometry args={[1.15, 0.9, 4]} />
                        <meshStandardMaterial map={tex.slate.map} bumpMap={tex.slate.bump} roughness={0.55} />
                    </mesh>
                </group>
            ))}
            {[-4.8, 4.8].map((x) => (
                <mesh key={x} position={[x, 15.2, -3.5]}>
                    <boxGeometry args={[0.9, 2.6, 0.9]} />
                    <meshStandardMaterial map={tex.brick.map} bumpMap={tex.brick.bump} roughness={0.95} />
                </mesh>
            ))}

            <Dentils />
            <Cresting />

            <group position={[0, 14.2, -2.4]}>
                {[-2.8, 0, 2.8].map((x) => (
                    <mesh key={x} position={[x, 0.4, 0]}>
                        <boxGeometry args={[0.12, 0.8, 0.12]} />
                        <meshStandardMaterial {...ironMat} />
                    </mesh>
                ))}
                <mesh position={[0, 0.78, 0]}>
                    <boxGeometry args={[6.4, 0.08, 0.1]} />
                    <meshStandardMaterial {...ironMat} />
                </mesh>
                <mesh position={[0, 0.78 + 1.0, 0.03]}>
                    <planeGeometry args={[8.23, 2.16]} />
                    <meshBasicMaterial map={tex.roofText} transparent toneMapped={false} side={THREE.DoubleSide} />
                </mesh>
                <sprite position={[0, 1.8, -0.1]} scale={[11, 4, 1]}>
                    <spriteMaterial map={tex.glow} color="#e0a85a" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
                </sprite>
                <pointLight position={[0, 1.8, 1.2]} intensity={22} distance={12} decay={2} color="#f0c070" />
            </group>

            <pointLight ref={doorLight} position={[0, 3.6, 3.4]} intensity={45} distance={30} decay={2} color="#f0c690" />
            <pointLight position={[0, 9, 9]} intensity={40} distance={30} decay={2} color="#f0d6a8" />
            <pointLight ref={innerLight} position={[0, 2.6, -1.4]} intensity={10} distance={10} decay={2} color="#f2dcae" />

            <mesh position={[0, 0.05, 8.4]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[6, 12.4]} />
                <meshBasicMaterial ref={spillMat} map={tex.spill} color="#e8cf9a" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>

            <mesh position={[0, 3, -2.2]}>
                <planeGeometry args={[6, 7.5]} />
                <meshBasicMaterial ref={lightMat} map={tex.light} color="#808080" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.02, -1.5]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[6, 1.4]} />
                <meshBasicMaterial color="#c9b283" />
            </mesh>
        </group>
    );
};

const HotelScene = ({ rig, onProgress, fontsReady }) => {
    const tex = useMemo(() => buildTextures(), []);

    useEffect(() => {
        if (!fontsReady) return;
        const fresh = makeRoofText();
        tex.roofText.image = fresh.image;
        tex.roofText.needsUpdate = true;
        fresh.dispose();
    }, [fontsReady, tex]);
    useEffect(
        () => () => {
            Object.values(tex).forEach((v) => (Array.isArray(v) ? v.forEach(disposeOne) : disposeOne(v)));
        },
        [tex]
    );

    return (
        <>
            <fog attach="fog" args={['#142b21', 30, 120]} />
            <SkyDome />
            <Stars />
            <Moon tex={tex} />
            <ambientLight intensity={0.6} color="#6f8068" />
            <hemisphereLight args={['#5a6a52', '#14100a', 0.5]} />
            <directionalLight position={[-30, 40, -10]} intensity={1.0} color="#bdbfa6" />
            <directionalLight position={[10, 12, 40]} intensity={0.5} color="#8a9a7c" />
            <Director rig={rig} onProgress={onProgress} />
            <Street tex={tex} />
            <City tex={tex} />
            <Egypt />
            <Lamps tex={tex} />
            <Hotel rig={rig} tex={tex} />
        </>
    );
};

export default HotelScene;
