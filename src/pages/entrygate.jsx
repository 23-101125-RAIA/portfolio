import React, { useCallback, useEffect, useState } from 'react';
import PeelTicket from '../compoents/common/PeelTicket';
import HotelIntro from '../compoents/layout/HotelIntro';
import { usePreloader } from '../compoents/layout/PreloaderProvider';
import ticket from '../assets/imgs/ticket.webp';
import logo from '../assets/imgs/logp.webp';
import logoR from '../assets/imgs/logo-r.webp';
import logoA1 from '../assets/imgs/logo-a1.webp';
import logoI from '../assets/imgs/logo-i.webp';
import logoA2 from '../assets/imgs/logo-a2.webp';
import logoStar from '../assets/imgs/logo-star.webp';
import './entrygate.css';
import '../genarel.css';

const GALLERY_PATH = '/gallery';

const TIMELINE = {
    exit: 3200,
    ticket: 3950
};

const LOGO_PARTS = [
    { key: 'r', src: logoR },
    { key: 'a1', src: logoA1 },
    { key: 'i', src: logoI },
    { key: 'a2', src: logoA2 },
    { key: 'star', src: logoStar }
];

const GLINTS = ['g1', 'g2', 'g3', 'g4', 'g5'];

const EntrygateMain = () => {
    const { go } = usePreloader();
    const [grabbed, setGrabbed] = useState(false);
    const [stage, setStage] = useState('intro');

    useEffect(() => {
        const timers = Object.entries(TIMELINE).map(([name, delay]) =>
            setTimeout(() => setStage(name), delay)
        );

        return () => timers.forEach(clearTimeout);
    }, []);

    const handleTear = () => go(GALLERY_PATH, 'Gallery');

    return (
        <div className="bk entrygate">
            {stage !== 'ticket' && (
                <div
                    className={`engraved-logo${stage === 'exit' ? ' is-leaving' : ''}`}
                    style={{ '--logo': `url(${logo})` }}
                    role="img"
                    aria-label="RAIA logo"
                >
                    {LOGO_PARTS.map(({ key, src }) => (
                        <div
                            key={key}
                            className={`logo-part is-${key}`}
                            style={{ '--mask': `url(${src})` }}
                        >
                            <i className="logo-groove" />
                            <i className="logo-floor" />
                            <i className="logo-leaf" />
                        </div>
                    ))}
                    <i className="logo-shine" />
                    {GLINTS.map((key) => (
                        <i key={key} className={`logo-glint is-${key}`} />
                    ))}
                </div>
            )}

            {stage === 'ticket' && (
                <div className="entrygate-stage">
                    <div className="entrygate-ticket">
                        <PeelTicket src={ticket} alt="Digital portfolio ticket, tear to enter" onGrab={setGrabbed} onTear={handleTear} />
                    </div>
                    <div className="entrygate-caption">
                        <p className={`entrygate-text${grabbed ? ' is-hidden' : ''}`}>
                            — Drag across the perforated edge to unseal the gallery —
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

const Entrygate = () => {
    const [phase, setPhase] = useState('intro');

    const handleEnter = useCallback(() => {
        setPhase('leaving');
    }, []);

    const handleExited = useCallback(() => setPhase('done'), []);

    return (
        <>
            {phase !== 'intro' && <EntrygateMain />}
            {phase !== 'done' && <HotelIntro leaving={phase === 'leaving'} onEnter={handleEnter} onExited={handleExited} />}
        </>
    );
};

export default Entrygate;