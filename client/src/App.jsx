import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';

import { DownloadProgress } from './components/DownloadProgress.jsx';
import { HeroInput } from './components/HeroInput.jsx';
import { HistorySection } from './components/HistorySection.jsx';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  LegalDocPage,
  NotFoundPage,
  SupportedSitesPage,
} from './components/InfoPages.jsx';
import { navigate } from './components/Link.jsx';
import { MediaResult } from './components/MediaResult.jsx';
import { MiniFooter } from './components/MiniFooter.jsx';
import { Navbar } from './components/Navbar.jsx';
import { SkeletonLoader } from './components/SkeletonLoader.jsx';
import { ToastStack } from './components/Toast.jsx';
import { ToolSeoContent } from './components/ToolSeoContent.jsx';
import { PAGE_META, TOOL_LANDING_DATA } from './data/seoPages.js';
import { detectPlatform, extractCleanUrl, PLATFORM_MAP } from './utils/platforms.js';

const HISTORY_KEY = 'allvideosaver_history_v1';
const THEME_KEY = 'allvideosaver_theme_v1';
const MAX_HISTORY = 12;

function normalizePath(p) {
  let s = String(p || '/').split('?')[0].split('#')[0];
  if (!s.startsWith('/')) s = `/${s}`;
  s = s.replace(/\/{2,}/g, '/');
  if (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
  return s.toLowerCase();
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.url === 'string' && !item.url.startsWith('demo://'))
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

function triggerFileDownload(jobId, filename, { allowSilent = false } = {}) {
  const link = document.createElement('a');
  link.href = `/api/jobs/${encodeURIComponent(jobId)}/file${allowSilent ? '?allowSilent=1' : ''}`;
  link.download = filename || 'download';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function syncHeadMeta(pathname, meta) {
  const is404 = !meta;
  const title = is404 ? '404 — Page Not Found | AllVideoSaver' : meta.title;
  const description = is404
    ? 'The page you requested could not be found.'
    : meta.description;

  document.title = title;

  const setMeta = (selector, attr, key, content) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta(
    'meta[name="robots"]',
    'name',
    'robots',
    is404 ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'
  );
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta(
    'meta[property="og:url"]',
    'property',
    'og:url',
    `${window.location.origin}${pathname === '/' ? '/' : pathname}`
  );

  let canonical = document.querySelector('link[rel="canonical"]');
  if (is404) {
    canonical?.remove();
  } else {
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute(
      'href',
      `${window.location.origin}${pathname === '/' ? '/' : pathname}`
    );
  }
}

export default function App() {
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname));
  const [theme, setTheme] = useState(loadTheme);
  const [url, setUrl] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('all');
  const [loading, setLoading] = useState(false);
  const [media, setMedia] = useState(null);
  const [errorState, setErrorState] = useState(null);
  const [engineStatus, setEngineStatus] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [toasts, setToasts] = useState([]);

  const [activeJob, setActiveJob] = useState(null);
  const [activeFormatId, setActiveFormatId] = useState(null);

  const sseRef = useRef(null);
  const pollRef = useRef(null);
  const savedJobIdsRef = useRef(new Set());

  const routeMeta = PAGE_META[pathname] || null;
  const isHome = pathname === '/';
  const isToolPage = routeMeta?.kind === 'tool';
  const isDownloaderRoute = isHome || isToolPage;
  const toolLandingData = isToolPage ? TOOL_LANDING_DATA[pathname] : null;

  // Listen to browser navigation (back/forward & <Link>)
  useEffect(() => {
    const onPop = () => setPathname(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Sync <head> metadata & route platform accent when navigating
  useEffect(() => {
    syncHeadMeta(pathname, routeMeta);
    if (routeMeta?.kind === 'tool') {
      setSelectedPlatform(routeMeta.platform || 'all');
      setErrorState(null);
    } else if (pathname === '/') {
      setSelectedPlatform('all');
    } else {
      setShowHistory(false);
    }
  }, [pathname, routeMeta]);

  const detectedPlatform = useMemo(() => detectPlatform(url), [url]);
  const visualPlatform = isDownloaderRoute
    ? detectedPlatform || media?.platform || selectedPlatform || 'all'
    : 'all';

  const hasWorkspaceContent = Boolean(
    loading || media || errorState || activeJob || (showHistory && history.length > 0)
  );

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-platform', visualPlatform);
  }, [visualPlatform]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
    } catch {
      // ignore
    }
    if (history.length === 0) setShowHistory(false);
  }, [history]);

  useEffect(() => {
    let alive = true;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive && data) setEngineStatus(data);
      })
      .catch(() => {
        if (alive) setEngineStatus({ ok: false, engine: { ytdlpAvailable: false } });
      });
    return () => {
      alive = false;
    };
  }, []);

  const stopJobListeners = useCallback(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => () => stopJobListeners(), [stopJobListeners]);

  const recordHistory = useCallback((itemMedia, fmt, jobData) => {
    const entry = {
      uid: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: itemMedia.originalUrl,
      platform: itemMedia.platform,
      title: jobData.filename?.replace(/\.[^.]+$/, '') || itemMedia.title,
      thumbnail: itemMedia.thumbnail,
      qualityLabel: fmt.qualityLabel,
      ext: jobData.ext || fmt.ext,
      fileSize: jobData.fileSize || fmt.filesize || 0,
      downloadedAt: Date.now(),
    };
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));
  }, []);

  const fetchVideoInfo = useCallback(async (rawInput) => {
    const rawTrimmed = String(rawInput ?? '').trim();
    const target = extractCleanUrl(rawTrimmed);
    if (!target) {
      setErrorState({
        message: 'Paste a YouTube, Instagram, Facebook, or TikTok link first.',
      });
      return;
    }

    // If user pasted share text or a Markdown link, normalize the input bar cleanly
    if (target !== rawTrimmed) {
      setUrl(target);
    }

    setLoading(true);
    setErrorState(null);
    setMedia(null);
    setShowHistory(false);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 98_000);

    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const data = isJson ? await res.json().catch(() => ({})) : {};

      if (!res.ok) {
        if (!isJson && (res.status === 502 || res.status === 503 || res.status === 504)) {
          setErrorState({
            code: `HTTP_${res.status}`,
            message: 'The server is waking up or timed out.',
            hint: 'On Render Free Tier, idle servers take 30–50 seconds to wake up. Wait a moment and click Try Again.',
            failedUrl: target,
          });
          return;
        }
        setErrorState({
          code: data.code || `HTTP_${res.status}`,
          message: data.error || `Could not retrieve video metadata (HTTP ${res.status}).`,
          hint: data.hint || null,
          details: data.details || null,
          failedUrl: target,
        });
        return;
      }

      setMedia(data);
      setSelectedPlatform(data.platform);
    } catch (err) {
      if (err?.name === 'AbortError') {
        setErrorState({
          code: 'CLIENT_TIMEOUT',
          message: 'Request timed out while fetching video info.',
          hint: 'The server may be waking up from sleep (Render Free Tier takes ~30–50s) or YouTube/platform responded slowly. Please click Try Again.',
          failedUrl: target,
        });
      } else {
        setErrorState({
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the backend server.',
          hint: 'Check your internet connection or make sure the Node.js server is running.',
          failedUrl: target,
        });
      }
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, []);

  const handlePaste = useCallback(async () => {
    try {
      if (!navigator.clipboard?.readText) {
        addToast('Press Ctrl+V / ⌘V to paste your link.', 'info');
        return;
      }
      const rawClip = (await navigator.clipboard.readText()).trim();
      if (!rawClip) {
        addToast('Clipboard is empty.', 'info');
        return;
      }
      const clip = extractCleanUrl(rawClip) || rawClip;
      setUrl(clip);
      const detected = detectPlatform(clip);
      if (detected) {
        addToast(`Pasted ${PLATFORM_MAP[detected].name} link`, 'success');
      }
    } catch {
      addToast('Press Ctrl+V / ⌘V to paste your link.', 'info');
    }
  }, [addToast]);

  const handleClear = useCallback(() => {
    setUrl('');
    setErrorState(null);
  }, []);

  const handleCopyLink = useCallback(
    async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        addToast('Link copied', 'success');
      } catch {
        addToast('Could not copy automatically.', 'info');
      }
    },
    [addToast]
  );

  const handleDownload = useCallback(
    async (fmt, customTitle) => {
      if (!media) return;
      stopJobListeners();
      setActiveFormatId(fmt.id);

      const currentMedia = media;
      setActiveJob({
        id: null,
        status: 'queued',
        stageLabel: 'Starting download…',
        percent: 2,
        filename: `${customTitle || media.title}.${fmt.ext}`,
      });

      try {
        const res = await fetch('/api/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: media.originalUrl,
            formatId: fmt.formatId,
            ext: fmt.ext,
            title: customTitle || media.title,
            qualityLabel: fmt.qualityLabel,
            mode: fmt.mode,
            requiresMerge: Boolean(fmt.requiresMerge),
            audioExtract: fmt.audioExtract || null,
            audioQuality: fmt.audioQuality || '192K',
            extractorClient: media.extractorClient || null,
          }),
        });

        const job = await res.json().catch(() => ({}));
        if (!res.ok) {
          setActiveJob({
            status: 'error',
            stageLabel: 'Could not start download',
            error: job.error || 'Server rejected the download request.',
            filename: `${customTitle || media.title}.${fmt.ext}`,
            percent: 0,
          });
          setActiveFormatId(null);
          addToast(job.error || 'Failed to start download', 'error');
          return;
        }

        setActiveJob(job);

        const handleJobUpdate = (data) => {
          setActiveJob(data);
          if (data.status === 'ready') {
            stopJobListeners();
            setActiveFormatId(null);
            if (!savedJobIdsRef.current.has(data.id)) {
              savedJobIdsRef.current.add(data.id);
              triggerFileDownload(data.id, data.filename);
              recordHistory(currentMedia, fmt, data);
              addToast(`Saving ${data.filename}`, 'success');
            }
          } else if (data.status === 'no_audio') {
            stopJobListeners();
            setActiveFormatId(null);
            addToast('No audio track found — silent download blocked.', 'info');
          } else if (data.status === 'error') {
            stopJobListeners();
            setActiveFormatId(null);
            addToast(data.error || 'Download failed', 'error');
          } else if (data.status === 'cancelled') {
            stopJobListeners();
            setActiveFormatId(null);
          }
        };

        const startPollingFallback = (jobId) => {
          if (pollRef.current) return;
          pollRef.current = setInterval(async () => {
            try {
              const r = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
              if (!r.ok) {
                stopJobListeners();
                return;
              }
              handleJobUpdate(await r.json());
            } catch {
              // retry next tick
            }
          }, 700);
        };

        if (typeof EventSource !== 'undefined') {
          const es = new EventSource(`/api/jobs/${encodeURIComponent(job.id)}/events`);
          sseRef.current = es;
          es.onmessage = (evt) => {
            try {
              handleJobUpdate(JSON.parse(evt.data));
            } catch {
              // ignore
            }
          };
          es.onerror = () => {
            es.close();
            sseRef.current = null;
            startPollingFallback(job.id);
          };
        } else {
          startPollingFallback(job.id);
        }
      } catch {
        setActiveJob({
          status: 'error',
          stageLabel: 'Network error',
          error: 'Lost connection to backend.',
          filename: `${customTitle || media.title}.${fmt.ext}`,
          percent: 0,
        });
        setActiveFormatId(null);
        addToast('Network error starting download', 'error');
      }
    },
    [media, stopJobListeners, recordHistory, addToast]
  );

  const handleCancelJob = useCallback(async () => {
    const jobId = activeJob?.id;
    stopJobListeners();
    setActiveFormatId(null);
    if (jobId) {
      try {
        await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    setActiveJob((prev) =>
      prev ? { ...prev, status: 'cancelled', stageLabel: 'Download cancelled' } : null
    );
    addToast('Download cancelled', 'info');
  }, [activeJob, stopJobListeners, addToast]);

  const handleSaveAgain = useCallback((job, opts) => {
    if (!job?.id) return;
    triggerFileDownload(job.id, job.filename, opts);
  }, []);

  const handleRefetchHistory = useCallback(
    (itemUrl) => {
      if (!isDownloaderRoute) navigate('/');
      setUrl(itemUrl);
      fetchVideoInfo(itemUrl);
    },
    [fetchVideoInfo, isDownloaderRoute]
  );

  const handleToggleHistory = useCallback(() => {
    if (!isDownloaderRoute) {
      navigate('/');
      setShowHistory(true);
      return;
    }
    setShowHistory((v) => !v);
  }, [isDownloaderRoute]);

  const handleResetHome = useCallback(() => {
    setMedia(null);
    setErrorState(null);
    setSelectedPlatform('all');
    setUrl('');
    setShowHistory(false);
  }, []);

  const mainClass = isHome
    ? `container main-content ${hasWorkspaceContent ? 'is-active' : 'is-centered'}`
    : isToolPage
      ? 'container main-content is-tool-page'
      : 'container main-content is-doc-page';

  return (
    <div className="app-shell">
      <div className="ambient-layer" aria-hidden="true">
        <div className="aurora-orb orb-1" />
        <div className="aurora-orb orb-2" />
        <div className="aurora-orb orb-3" />
        <div className="grid-overlay" />
      </div>

      <Navbar
        currentPath={pathname}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        engineStatus={engineStatus}
        historyCount={history.length}
        showHistory={showHistory}
        onToggleHistory={handleToggleHistory}
        onResetHome={handleResetHome}
      />

      <main className={mainClass}>
        {isDownloaderRoute && (
          <>
            <HeroInput
              url={url}
              onUrlChange={(val) => {
                setUrl(val);
                if (errorState) setErrorState(null);
              }}
              selectedPlatform={selectedPlatform}
              detectedPlatform={detectedPlatform}
              onSelectPlatform={setSelectedPlatform}
              onSubmit={fetchVideoInfo}
              onPaste={handlePaste}
              onClear={handleClear}
              loading={loading}
              compact={isHome && hasWorkspaceContent}
              headingPrefix={toolLandingData ? toolLandingData.headingPrefix : 'Download'}
              headingGradient={toolLandingData ? toolLandingData.headingGradient : 'any video.'}
              tagline={toolLandingData ? toolLandingData.tagline : ''}
              customPlaceholder={toolLandingData ? toolLandingData.placeholder : ''}
              showPlatformBar={isHome || pathname === '/mp3-audio-converter'}
              breadcrumb={isToolPage ? routeMeta.breadcrumb : ''}
            />

            {hasWorkspaceContent && (
              <div className="workspace-zone">
                {activeJob && (
                  <DownloadProgress
                    job={activeJob}
                    onCancel={handleCancelJob}
                    onSaveAgain={handleSaveAgain}
                    onDismiss={() => setActiveJob(null)}
                  />
                )}

                {errorState && !loading && (
                  <div className="error-card animate-in" role="alert">
                    <div className="error-icon-wrap">
                      <AlertTriangle size={19} />
                    </div>
                    <div className="error-content">
                      <div className="error-title-row">
                        <h3 className="error-title">{errorState.message}</h3>
                        {errorState.code && (
                          <span className="error-code-pill">{errorState.code}</span>
                        )}
                      </div>
                      {errorState.hint && <p className="error-hint">{errorState.hint}</p>}
                      {errorState.details && (
                        <details className="error-details">
                          <summary>Technical details</summary>
                          <pre>{errorState.details}</pre>
                        </details>
                      )}
                      {errorState.failedUrl && (
                        <div className="error-actions">
                          <button
                            type="button"
                            className="ghost-btn"
                            onClick={() => fetchVideoInfo(errorState.failedUrl)}
                          >
                            <RefreshCw size={14} />
                            <span>Try Again</span>
                          </button>
                          {errorState.details && (
                            <button
                              type="button"
                              className="ghost-btn"
                              onClick={() =>
                                handleCopyLink(
                                  `[${errorState.code || 'ERROR'}] ${errorState.message}\n${errorState.details}`
                                )
                              }
                            >
                              <span>Copy error</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="icon-btn-sm"
                      onClick={() => setErrorState(null)}
                      aria-label="Dismiss error"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}

                {loading && (
                  <SkeletonLoader
                    platformName={
                      PLATFORM_MAP[detectedPlatform || selectedPlatform]?.name || 'video'
                    }
                  />
                )}

                {media && !loading && (
                  <MediaResult
                    media={media}
                    defaultTab={routeMeta?.defaultTab || 'combined'}
                    activeJob={activeJob}
                    activeFormatId={activeFormatId}
                    onDownload={handleDownload}
                    onCopyLink={handleCopyLink}
                    onClose={() => setMedia(null)}
                  />
                )}

                {showHistory && history.length > 0 && (
                  <HistorySection
                    items={history}
                    onRefetch={handleRefetchHistory}
                    onRemove={(uid) =>
                      setHistory((prev) => prev.filter((item) => item.uid !== uid))
                    }
                    onClear={() => {
                      setHistory([]);
                      addToast('History cleared', 'info');
                    }}
                    onClose={() => setShowHistory(false)}
                  />
                )}
              </div>
            )}

            {/* Focused SEO blocks appear ONLY on dedicated landing pages — Homepage (/) stays minimal! */}
            {isToolPage && toolLandingData && (
              <ToolSeoContent
                path={pathname}
                data={toolLandingData}
                breadcrumb={routeMeta.breadcrumb}
              />
            )}
          </>
        )}

        {routeMeta?.kind === 'supported' && <SupportedSitesPage />}
        {routeMeta?.kind === 'faq' && <FaqPage />}
        {routeMeta?.kind === 'about' && <AboutPage />}
        {routeMeta?.kind === 'contact' && <ContactPage onToast={addToast} />}
        {routeMeta?.kind === 'legal' && <LegalDocPage docId={routeMeta.docId} />}
        {!routeMeta && <NotFoundPage />}
      </main>

      <MiniFooter currentPath={pathname} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
