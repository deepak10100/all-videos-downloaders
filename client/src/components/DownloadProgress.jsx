import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatBytes } from '../utils/format.js';

export function DownloadProgress({ job, onCancel, onSaveAgain, onDismiss }) {
  if (!job) return null;

  const isWorking = ['queued', 'downloading', 'merging', 'converting'].includes(job.status);
  const isReady = job.status === 'ready';
  const isNoAudio = job.status === 'no_audio';
  const isError = job.status === 'error';
  const isCancelled = job.status === 'cancelled';

  const pct = Math.min(100, Math.max(0, job.percent || 0));

  return (
    <div
      className={`progress-banner animate-in ${
        isReady
          ? 'is-ready'
          : isNoAudio
            ? 'is-no-audio'
            : isError
              ? 'is-error'
              : isCancelled
                ? 'is-cancelled'
                : ''
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="progress-top">
        <div className="progress-title-group">
          <span className="progress-icon">
            {isWorking && <Loader2 size={18} className="spin" />}
            {isReady && <CheckCircle2 size={18} />}
            {isNoAudio && <VolumeX size={18} />}
            {(isError || isCancelled) && <AlertCircle size={18} />}
          </span>
          <div className="progress-text">
            <div className="progress-filename" title={job.filename}>
              {job.filename}
            </div>
            <div className="progress-meta">
              <span>{job.stageLabel}</span>
              {isWorking && job.speed && (
                <>
                  <span className="meta-sep">·</span>
                  <span className="mono">{job.speed}</span>
                </>
              )}
              {isWorking && job.total && (
                <>
                  <span className="meta-sep">·</span>
                  <span className="mono">{job.total}</span>
                </>
              )}
              {isWorking && job.eta && (
                <>
                  <span className="meta-sep">·</span>
                  <span className="mono">ETA {job.eta}</span>
                </>
              )}
              {(isReady || isNoAudio) && job.fileSize && (
                <>
                  <span className="meta-sep">·</span>
                  <span className="mono">{formatBytes(job.fileSize)}</span>
                </>
              )}
              {isReady && job.hasAudio === true && (
                <span className="audio-verified-pill">
                  <Volume2 size={11} />
                  <span>{job.audioCodec ? `Sound · ${job.audioCodec}` : 'Sound Verified'}</span>
                </span>
              )}
            </div>
            {isError && job.error && <div className="progress-err-msg">{job.error}</div>}
            {isNoAudio && job.error && <div className="progress-warn-msg">{job.error}</div>}
            {(isError || isNoAudio) && job.hint && (
              <div className="progress-err-hint">{job.hint}</div>
            )}
            {isReady && job.warning && <div className="progress-warn-msg">{job.warning}</div>}
          </div>
        </div>

        <div className="progress-actions">
          {isWorking && (
            <>
              <span className="progress-pct mono">{pct}%</span>
              <button
                type="button"
                className="ghost-btn danger-hover"
                onClick={onCancel}
                title="Cancel download"
              >
                <X size={15} />
                <span>Cancel</span>
              </button>
            </>
          )}
          {isReady && (
            <>
              <button
                type="button"
                className="mini-gradient-btn"
                onClick={() => onSaveAgain(job)}
              >
                <Download size={14} />
                <span>Save Again</span>
              </button>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={onDismiss}
                aria-label="Dismiss"
              >
                <X size={15} />
              </button>
            </>
          )}
          {isNoAudio && (
            <>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => onSaveAgain(job, { allowSilent: true })}
                title="Download video without audio anyway"
              >
                <Download size={14} />
                <span>Save Muted</span>
              </button>
              <button
                type="button"
                className="icon-btn-sm"
                onClick={onDismiss}
                aria-label="Dismiss"
              >
                <X size={15} />
              </button>
            </>
          )}
          {(isError || isCancelled) && (
            <button
              type="button"
              className="icon-btn-sm"
              onClick={onDismiss}
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="progress-track">
        <div
          className={`progress-fill ${isWorking ? 'shimmer' : ''}`}
          style={{
            width: `${isReady || isNoAudio ? 100 : isError || isCancelled ? 0 : Math.max(4, pct)}%`,
          }}
        />
      </div>
    </div>
  );
}
