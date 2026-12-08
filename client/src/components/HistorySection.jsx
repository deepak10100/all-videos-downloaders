import React from 'react';
import { History, RotateCcw, Trash2, X } from 'lucide-react';
import { formatBytes, timeAgo } from '../utils/format.js';
import { PLATFORM_MAP } from '../utils/platforms.js';
import { PlatformIcon } from './BrandIcons.jsx';

export function HistorySection({ items, onRefetch, onRemove, onClear, onClose }) {
  if (!items || items.length === 0) return null;

  return (
    <section id="history" className="history-panel animate-in">
      <div className="history-panel-head">
        <div className="history-panel-title">
          <History size={15} />
          <span>Recent Downloads</span>
          <span className="nav-count mono">{items.length}</span>
        </div>

        <div className="history-panel-actions">
          <button type="button" className="ghost-btn danger-hover" onClick={onClear}>
            <Trash2 size={13} />
            <span>Clear</span>
          </button>
          <button
            type="button"
            className="icon-btn-sm"
            onClick={onClose}
            aria-label="Hide history"
            title="Hide history"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="history-grid">
        {items.map((item) => {
          const p = PLATFORM_MAP[item.platform] || PLATFORM_MAP.youtube;
          return (
            <article key={item.uid} className="history-card">
              <div className="history-thumb-wrap" style={{ background: p.gradient }}>
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    className="history-thumb"
                    loading="lazy"
                  />
                ) : (
                  <PlatformIcon platform={item.platform} size={20} colored={false} />
                )}
                <span className="history-plat-badge">
                  <PlatformIcon platform={item.platform} size={11} colored />
                </span>
              </div>

              <div className="history-body">
                <h3 className="history-title" title={item.title}>
                  {item.title}
                </h3>
                <div className="history-meta mono">
                  <span>{item.qualityLabel}</span>
                  <span className="meta-sep">·</span>
                  <span>{(item.ext || 'MP4').toUpperCase()}</span>
                  {item.fileSize > 0 && (
                    <>
                      <span className="meta-sep">·</span>
                      <span>{formatBytes(item.fileSize)}</span>
                    </>
                  )}
                </div>
                <div className="history-footer">
                  <span className="history-time">{timeAgo(item.downloadedAt)}</span>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="history-btn"
                      onClick={() => onRefetch(item.url)}
                      title="Fetch this video again"
                    >
                      <RotateCcw size={12} />
                      <span>Refetch</span>
                    </button>
                    <button
                      type="button"
                      className="history-btn-icon"
                      onClick={() => onRemove(item.uid)}
                      aria-label="Remove entry"
                      title="Remove"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
