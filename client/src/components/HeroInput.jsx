import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  ClipboardPaste,
  Link2,
  Loader2,
  X,
} from 'lucide-react';
import { PLATFORM_LIST, PLATFORM_MAP } from '../utils/platforms.js';
import { PlatformIcon } from './BrandIcons.jsx';
import { Link } from './Link.jsx';

export function HeroInput({
  url,
  onUrlChange,
  selectedPlatform,
  detectedPlatform,
  onSelectPlatform,
  onSubmit,
  onPaste,
  onClear,
  loading,
  compact,
  headingPrefix = 'Download',
  headingGradient = 'any video.',
  tagline = '',
  customPlaceholder = '',
  showPlatformBar = true,
  breadcrumb = '',
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activePlatformId = detectedPlatform || (selectedPlatform !== 'all' ? selectedPlatform : null);
  const activePlatform = activePlatformId ? PLATFORM_MAP[activePlatformId] : null;

  const placeholder =
    customPlaceholder ||
    (activePlatform
      ? activePlatform.placeholder
      : 'Paste a YouTube, Instagram, Facebook, or TikTok link…');

  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmit(url);
  };

  return (
    <section className={`hero ${compact ? 'is-compact' : ''}`}>
      {breadcrumb && (
        <nav className="breadcrumb breadcrumb-center" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">
            Home
          </Link>
          <span className="breadcrumb-sep" aria-hidden="true">/</span>
          <span className="breadcrumb-current" aria-current="page">
            {breadcrumb}
          </span>
        </nav>
      )}

      <h1 className="hero-title">
        {headingPrefix} <span className="hero-title-gradient">{headingGradient}</span>
      </h1>

      {tagline && <p className="hero-tagline">{tagline}</p>}

      {/* Supported platform selector / auto-detect pills */}
      {showPlatformBar && (
        <div className="platform-bar" role="tablist" aria-label="Select platform">
          {PLATFORM_LIST.map((p) => {
            const isActive = detectedPlatform
              ? detectedPlatform === p.id
              : selectedPlatform === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`platform-pill ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  onSelectPlatform(selectedPlatform === p.id ? 'all' : p.id);
                  inputRef.current?.focus();
                }}
              >
                <PlatformIcon platform={p.id} size={16} colored />
                <span>{p.name}</span>
                {detectedPlatform === p.id && <span className="detected-dot" title="Auto-detected" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Reactive gradient URL command bar */}
      <form className="url-form" onSubmit={handleFormSubmit} noValidate>
        <div className={`url-ring ${loading ? 'is-loading' : ''}`}>
          <div className="url-inner">
            <div className="url-leading-icon" aria-hidden="true">
              {activePlatformId ? (
                <PlatformIcon platform={activePlatformId} size={20} colored />
              ) : (
                <Link2 size={20} />
              )}
            </div>

            <input
              ref={inputRef}
              type="url"
              inputMode="url"
              autoComplete="off"
              autoCorrect="off"
              spellCheck="false"
              autoFocus
              className="url-input"
              placeholder={placeholder}
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && url) {
                  e.preventDefault();
                  onClear();
                }
              }}
              aria-label="Video URL"
              disabled={loading}
            />

            <div className="url-controls">
              {url ? (
                <button
                  type="button"
                  className="paste-btn"
                  onClick={() => {
                    onClear();
                    inputRef.current?.focus();
                  }}
                  title="Clear link"
                  aria-label="Clear link"
                  disabled={loading}
                >
                  <X size={16} />
                  <span className="paste-btn-label">Clear</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="paste-btn"
                  onClick={onPaste}
                  title="Paste from clipboard"
                  aria-label="Paste from clipboard"
                  disabled={loading}
                >
                  <ClipboardPaste size={16} />
                  <span className="paste-btn-label">Paste</span>
                </button>
              )}

              <button type="submit" className="fetch-btn" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 size={17} className="spin" />
                    <span>Fetching…</span>
                  </>
                ) : (
                  <>
                    <span>Fetch Video</span>
                    <ArrowRight size={17} className="fetch-arrow" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Shows active platform format info only when relevant */}
        <div className="url-meta-row">
          {detectedPlatform ? (
            <div className="url-hint">
              <span className="hint-badge">Detected</span>
              <span>
                {PLATFORM_MAP[detectedPlatform].name} · {PLATFORM_MAP[detectedPlatform].formatsHint}
              </span>
            </div>
          ) : activePlatform ? (
            <div className="url-hint">
              <span>{activePlatform.formatsHint}</span>
            </div>
          ) : null}
        </div>
      </form>
    </section>
  );
}
