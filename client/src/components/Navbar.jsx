import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, History, Moon, Music2, Sun } from 'lucide-react';
import { TOOL_NAV_ITEMS } from '../data/seoPages.js';
import { BrandLogo, PlatformIcon } from './BrandIcons.jsx';
import { Link } from './Link.jsx';

export function Navbar({
  currentPath,
  theme,
  onToggleTheme,
  engineStatus,
  historyCount,
  showHistory,
  onToggleHistory,
  onResetHome,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const ready = engineStatus?.engine?.ytdlpAvailable;
  const hasFfmpeg = engineStatus?.engine?.ffmpegAvailable;

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link
          to="/"
          className="brand"
          onClick={() => onResetHome?.()}
          title="AllVideoSaver Home"
        >
          <BrandLogo size={32} />
          <span className="brand-name">
            AllVideo<span className="gradient-text">Saver</span>
          </span>
        </Link>

        <div className="nav-actions">
          {/* Compact Tools Dropdown — keeps header minimal while making every SEO page 1-click reachable */}
          <div className="dropdown-wrap" ref={menuRef}>
            <button
              type="button"
              className={`nav-pill-btn ${menuOpen ? 'is-active' : ''}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span>Tools</span>
              <ChevronDown size={14} className={`dd-chevron ${menuOpen ? 'is-open' : ''}`} />
            </button>

            {menuOpen && (
              <div className="dropdown-menu animate-in" role="menu">
                <div className="dd-label">Downloaders</div>
                {TOOL_NAV_ITEMS.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    role="menuitem"
                    className={`dd-item ${currentPath === item.path ? 'is-current' : ''}`}
                  >
                    <span className="dd-icon">
                      {item.platform === 'audio' ? (
                        <Music2 size={15} />
                      ) : (
                        <PlatformIcon platform={item.platform} size={15} colored />
                      )}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                ))}
                <div className="dd-sep" />
                <Link
                  to="/supported-sites"
                  role="menuitem"
                  className={`dd-item ${currentPath === '/supported-sites' ? 'is-current' : ''}`}
                >
                  Supported Formats
                </Link>
                <Link
                  to="/faq"
                  role="menuitem"
                  className={`dd-item ${currentPath === '/faq' ? 'is-current' : ''}`}
                >
                  FAQ
                </Link>
              </div>
            )}
          </div>

          {historyCount > 0 && (
            <button
              type="button"
              className={`nav-pill-btn ${showHistory ? 'is-active' : ''}`}
              onClick={onToggleHistory}
              aria-expanded={showHistory}
              title="Toggle download history"
            >
              <History size={15} />
              <span className="nav-pill-label">History</span>
              <span className="nav-count mono">{historyCount}</span>
            </button>
          )}

          <div
            className={`engine-pill ${ready ? 'engine-online' : engineStatus ? 'engine-warn' : ''}`}
            title={
              ready
                ? `yt-dlp ${engineStatus.engine.ytdlpVersion}${hasFfmpeg ? ' · FFmpeg ready' : ''}`
                : 'Checking server status…'
            }
          >
            <span className="status-dot" />
            <span className="engine-pill-text">
              {ready ? 'Online' : engineStatus ? 'Limited' : 'Connecting…'}
            </span>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </div>
    </header>
  );
}
