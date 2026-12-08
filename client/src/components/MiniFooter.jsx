import React from 'react';
import { Link } from './Link.jsx';

export function MiniFooter({ currentPath }) {
  const toolLinks = [
    { to: '/youtube-video-downloader', label: 'YouTube' },
    { to: '/instagram-video-downloader', label: 'Instagram' },
    { to: '/facebook-video-downloader', label: 'Facebook' },
    { to: '/tiktok-video-downloader', label: 'TikTok' },
    { to: '/mp3-audio-converter', label: 'MP3' },
  ];

  const pageLinks = [
    { to: '/supported-sites', label: 'Formats' },
    { to: '/faq', label: 'FAQ' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
    { to: '/privacy-policy', label: 'Privacy' },
    { to: '/terms-of-service', label: 'Terms' },
    { to: '/dmca', label: 'DMCA' },
  ];

  return (
    <footer className="mini-footer">
      <div className="container mini-footer-inner">
        <nav className="footer-link-row" aria-label="Footer navigation">
          {toolLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={`footer-link ${currentPath === l.to ? 'is-current' : ''}`}
            >
              {l.label}
            </Link>
          ))}
          <span className="footer-divider" aria-hidden="true">·</span>
          {pageLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={`footer-link ${currentPath === l.to ? 'is-current' : ''}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="footer-disclaimer">
          For personal &amp; authorized downloads only · © {new Date().getFullYear()} AllVideoSaver
        </p>
      </div>
    </footer>
  );
}
