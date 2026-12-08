import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  Music2,
  Pencil,
  ThumbsUp,
  User,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatBytes, formatCount, formatDate, formatDuration } from '../utils/format.js';
import { PLATFORM_MAP } from '../utils/platforms.js';
import { PlatformIcon } from './BrandIcons.jsx';

export function MediaResult({
  media,
  defaultTab = 'combined',
  activeJob,
  activeFormatId,
  onDownload,
  onCopyLink,
  onClose,
}) {
  const [tab, setTab] = useState(defaultTab);
  const [editingName, setEditingName] = useState(false);
  const [customTitle, setCustomTitle] = useState(media.title || '');
  const [copied, setCopied] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  useEffect(() => {
    setCustomTitle(media.title || '');
    setEditingName(false);
    setThumbError(false);
    if (defaultTab === 'audio' && media.formats.audio.length > 0) {
      setTab('audio');
    } else if (media.formats.combined.length > 0) {
      setTab('combined');
    } else if (media.formats.videoOnly.length > 0) {
      setTab('videoOnly');
    } else if (media.formats.audio.length > 0) {
      setTab('audio');
    } else {
      setTab('combined');
    }
  }, [
    media.id,
    media.originalUrl,
    media.title,
    media.formats.combined.length,
    media.formats.audio.length,
    media.formats.videoOnly.length,
    defaultTab,
  ]);

  const platformMeta = PLATFORM_MAP[media.platform] || PLATFORM_MAP.youtube;
  const isVertical = media.aspectRatio === 'vertical';
  const durationLabel = formatDuration(media.duration);
  const viewsLabel = formatCount(media.viewCount);
  const likesLabel = formatCount(media.likeCount);
  const dateLabel = formatDate(media.uploadDate);

  const isBusy =
    activeJob && ['queued', 'downloading', 'merging', 'converting'].includes(activeJob.status);

  const tabs = [
    {
      id: 'combined',
      label: 'Video + Audio',
      icon: Film,
      count: media.formats.combined.length,
    },
    {
      id: 'audio',
      label: 'Audio Only',
      icon: Music2,
      count: media.formats.audio.length,
    },
    {
      id: 'videoOnly',
      label: 'Video Only (Muted)',
      icon: VideoOff,
      count: media.formats.videoOnly.length,
    },
  ].filter(
    (t) =>
      t.count > 0 ||
      (t.id === 'combined' && media.formats.videoOnly.length === 0 && media.formats.audio.length === 0)
  );

  const formats = media.formats[tab] || [];

  const handleCopy = () => {
    onCopyLink(media.webpageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const thumbDownloadHref = media.rawThumbnail
    ? `/api/thumbnail?url=${encodeURIComponent(media.rawThumbnail)}&download=1&name=${encodeURIComponent(
        (customTitle || media.title || 'cover').slice(0, 80)
      )}`
    : null;

  return (
    <div className="result-card animate-in" data-platform-card={media.platform}>
      <div className="result-header">
        <div className="result-badges-left">
          <span className="platform-chip">
            <PlatformIcon platform={media.platform} size={14} colored />
            <span>{platformMeta.name}</span>
          </span>
          {media.resolution && <span className="meta-pill mono">{media.resolution}</span>}
          {isVertical && <span className="meta-pill">9:16</span>}
        </div>

        <button
          type="button"
          className="icon-btn-sm"
          onClick={onClose}
          aria-label="Close result"
          title="Close"
        >
          <X size={16} />
        </button>
      </div>

      <div className="result-grid">
        {/* Left column: Thumbnail + creator stats + quick utilities */}
        <div className="media-left">
          <div className={`thumb-frame ${isVertical ? 'is-vertical' : ''}`}>
            {media.thumbnail && !thumbError ? (
              <>
                {isVertical && (
                  <img
                    src={media.thumbnail}
                    alt=""
                    aria-hidden="true"
                    className="thumb-backdrop"
                  />
                )}
                <img
                  src={media.thumbnail}
                  alt={media.title}
                  className="thumb-img"
                  onError={() => setThumbError(true)}
                />
              </>
            ) : (
              <div className="thumb-fallback" style={{ background: platformMeta.gradient }}>
                <PlatformIcon platform={media.platform} size={42} colored={false} />
              </div>
            )}

            {durationLabel && <span className="thumb-duration mono">{durationLabel}</span>}
          </div>

          <div className="creator-box">
            <div className="creator-row">
              <div className="creator-avatar" style={{ background: platformMeta.gradient }}>
                <User size={15} />
              </div>
              <div className="creator-info">
                <div className="creator-name" title={media.uploader}>
                  {media.uploader}
                </div>
                {media.uploaderHandle && (
                  <div className="creator-handle mono">{media.uploaderHandle}</div>
                )}
              </div>
            </div>

            {(viewsLabel || likesLabel || dateLabel) && (
              <div className="stats-row">
                {viewsLabel && (
                  <span className="stat-item" title="Views">
                    <Eye size={13} />
                    <span>{viewsLabel}</span>
                  </span>
                )}
                {likesLabel && (
                  <span className="stat-item" title="Likes">
                    <ThumbsUp size={13} />
                    <span>{likesLabel}</span>
                  </span>
                )}
                {dateLabel && (
                  <span className="stat-item" title="Upload date">
                    <Calendar size={13} />
                    <span>{dateLabel}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="quick-actions">
            {thumbDownloadHref && (
              <a
                href={thumbDownloadHref}
                download
                className="ghost-btn"
                title="Download thumbnail cover"
              >
                <ImageIcon size={14} />
                <span>Cover</span>
              </a>
            )}
            <button type="button" className="ghost-btn" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              href={media.webpageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ghost-btn"
              title="Open original video"
            >
              <ExternalLink size={14} />
              <span>Source</span>
            </a>
          </div>
        </div>

        {/* Right column: Title, custom filename, format tabs & quality list */}
        <div className="media-right">
          <h2 className="media-title">{media.title}</h2>

          {/* Inline filename editor */}
          <div className="filename-bar">
            <span className="filename-label">Filename:</span>
            {editingName ? (
              <div className="filename-edit-wrap">
                <input
                  type="text"
                  className="filename-input"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') setEditingName(false);
                  }}
                  maxLength={120}
                  autoFocus
                />
                <button
                  type="button"
                  className="filename-save-btn"
                  onClick={() => setEditingName(false)}
                  title="Done"
                >
                  <Check size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="filename-preview-btn"
                onClick={() => setEditingName(true)}
                title="Click to rename downloaded file"
              >
                <span className="filename-value">{customTitle || media.title}</span>
                <Pencil size={12} className="filename-pencil" />
              </button>
            )}
          </div>

          {/* Segmented mode tabs */}
          <div className="mode-tabs" role="tablist" aria-label="Format category">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`mode-tab ${active ? 'is-active' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  <Icon size={15} />
                  <span>{t.label}</span>
                  <span className="tab-count mono">{t.count}</span>
                </button>
              );
            })}
          </div>

          {/* Honest notice when source post provides no audio stream */}
          {media.hasAudio === false && media.audioUnavailableReason && (
            <div className="audio-notice" role="status">
              <VolumeX size={15} />
              <span>{media.audioUnavailableReason}</span>
            </div>
          )}

          {/* Quality list */}
          <div className="format-list" role="region" aria-label="Available formats">
            {formats.length === 0 ? (
              <div className="format-empty">No streams available in this category.</div>
            ) : (
              formats.map((fmt) => {
                const isThisActive = isBusy && activeFormatId === fmt.id;
                const codecLine =
                  fmt.mode === 'audio'
                    ? `${fmt.ext.toUpperCase()} · ${fmt.acodec || 'Audio'}`
                    : fmt.mode === 'videoOnly'
                      ? `${fmt.ext.toUpperCase()} · ${fmt.vcodec || 'Video'}`
                      : `${fmt.ext.toUpperCase()} · ${[fmt.vcodec, fmt.acodec]
                          .filter(Boolean)
                          .join(' + ')}`;

                return (
                  <div
                    key={fmt.id}
                    className={`format-row ${fmt.recommended ? 'is-recommended' : ''} ${
                      isThisActive ? 'is-downloading' : ''
                    }`}
                  >
                    <div className="fmt-main">
                      <div className="fmt-quality-line">
                        <span className="fmt-quality mono">{fmt.qualityLabel}</span>
                        {fmt.recommended && <span className="fmt-badge badge-rec">Best</span>}
                        {fmt.badges.slice(0, 3).map((b) => (
                          <span
                            key={b}
                            className={`fmt-badge ${
                              b === '4K' || b === '2K'
                                ? 'badge-4k'
                                : b === 'No Watermark' || b === 'Universal'
                                  ? 'badge-clean'
                                  : b === 'Watermark' || b === 'Muted'
                                    ? 'badge-muted'
                                    : ''
                            }`}
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                      <div className="fmt-sub">
                        <span className="mono">{codecLine}</span>
                        <span className="meta-sep">·</span>
                        <span className="fmt-audio-ind">
                          {fmt.hasAudio ? (
                            <>
                              <Volume2 size={12} />
                              <span>With sound</span>
                            </>
                          ) : (
                            <>
                              <VolumeX size={12} />
                              <span>No audio</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="fmt-right">
                      <span className="fmt-size mono">
                        {formatBytes(fmt.filesize, fmt.filesizeEstimated)}
                      </span>
                      <button
                        type="button"
                        className={`dl-btn ${fmt.recommended ? 'dl-btn-primary' : ''}`}
                        disabled={isBusy}
                        onClick={() => onDownload(fmt, customTitle.trim() || media.title)}
                      >
                        {isThisActive ? (
                          <>
                            <Loader2 size={14} className="spin" />
                            <span className="mono">{activeJob?.percent || 0}%</span>
                          </>
                        ) : (
                          <>
                            <Download size={14} />
                            <span>Download</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
