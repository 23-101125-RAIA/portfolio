import React from 'react';
import './Sitemap.css';
import '../genarel.css';

import Header from '../compoents/layout/Header';
import Footer from '../compoents/layout/Footer';

const DOMAIN = 'https://raiayakout.com';

const PAGES = [
    { label: 'Home', path: '/' },
    { label: 'Gallery', path: '/gallery' },
    { label: 'Categories', path: '/categories' },
    { label: 'Timeline', path: '/timeline' },
    { label: 'Projects', path: '/projects' },
    { label: 'Tools', path: '/tools' },
    { label: 'Experiments', path: '/experiments' },
    { label: 'About', path: '/about' },
    { label: 'Exhibition', path: '/exhibition' },
    { label: 'Contact', path: '/contact' },
    { label: 'FAQ', path: '/faq' },
    { label: 'Privacy', path: '/privacy' },
    { label: 'Sitemap', path: '/SiteMap' }
];

const Sitemap = () => {
    return (
        <div className="bkk">
            <Header />

            <main className="sitemap">
                <ul className="sitemap-list">
                    {PAGES.map((page, index) => {
                        const url = `${DOMAIN}${page.path === '/' ? '' : page.path}`;
                        return (
                            <li
                                className="sitemap-item"
                                key={page.path}
                                style={{ animationDelay: `${index * 0.07}s` }}
                            >
                                <a className="sitemap-link" href={url}>
                                    <span className="sitemap-number">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <span className="sitemap-url">{url}</span>
                                </a>
                            </li>
                        );
                    })}
                </ul>
            </main>

            <Footer />
        </div>
    );
};

export default Sitemap;