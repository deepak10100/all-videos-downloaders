import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Globe,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  ALL_FAQS,
  LAST_UPDATED,
  LEGAL_DOCS,
  SUPPORTED_MATRIX,
  TOOL_NAV_ITEMS,
} from '../data/seoPages.js';
import { PlatformIcon } from './BrandIcons.jsx';
import { Link } from './Link.jsx';

function Breadcrumb({ current }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <Link to="/" className="breadcrumb-link">
        Home
      </Link>
      <ChevronRight size={13} className="breadcrumb-sep" aria-hidden="true" />
      <span className="breadcrumb-current" aria-current="page">
        {current}
      </span>
    </nav>
  );
}

/* --------------------------------------------------------------------------
   Supported Sites & Formats (/supported-sites)
   -------------------------------------------------------------------------- */
export function SupportedSitesPage() {
  return (
    <article className="doc-shell animate-in">
      <Breadcrumb current="Supported Sites" />

      <header className="doc-header">
        <h1 className="doc-title">
          Supported <span className="gradient-text">Platforms &amp; Formats</span>
        </h1>
        <p className="doc-subtitle">
          Verified domains, URL types, maximum video resolutions, and audio formats handled by the
          AllVideoSaver extraction engine.
        </p>
      </header>

      <div className="matrix-grid">
        {SUPPORTED_MATRIX.map((row) => (
          <section key={row.platform} className="matrix-card">
            <div className="matrix-head">
              <div className="matrix-brand">
                <PlatformIcon platform={row.platform} size={20} colored />
                <h2>{row.name}</h2>
              </div>
              <Link to={row.path} className="matrix-cta">
                <span>Open tool</span>
                <ArrowRight size={14} />
              </Link>
            </div>
            <dl className="matrix-dl">
              <div>
                <dt>Allowed Domains</dt>
                <dd className="mono">{row.domains}</dd>
              </div>
              <div>
                <dt>Content Types</dt>
                <dd>{row.types}</dd>
              </div>
              <div>
                <dt>Resolutions</dt>
                <dd>{row.qualities}</dd>
              </div>
              <div>
                <dt>Codecs &amp; Audio</dt>
                <dd className="mono">{row.codecs}</dd>
              </div>
            </dl>
          </section>
        ))}
      </div>

      <section className="doc-card mt-24">
        <h2>Audio Extraction Formats</h2>
        <p>
          Every supported platform also works with our{' '}
          <Link to="/mp3-audio-converter" className="inline-link">
            MP3 Audio Converter
          </Link>
          . Choose <strong>MP3</strong> (320, 192, or 128 kbps converted via FFmpeg) for universal
          device compatibility, or save the untouched native <strong>M4A (AAC)</strong> and{' '}
          <strong>WEBM (Opus)</strong> streams with zero re-encoding.
        </p>
      </section>
    </article>
  );
}

/* --------------------------------------------------------------------------
   FAQ (/faq)
   -------------------------------------------------------------------------- */
export function FaqPage() {
  const [openIdx, setOpenIdx] = useState(0);
  const [activeCat, setActiveCat] = useState('All');

  const categories = ['All', ...Array.from(new Set(ALL_FAQS.map((f) => f.category)))];
  const visible = activeCat === 'All' ? ALL_FAQS : ALL_FAQS.filter((f) => f.category === activeCat);

  return (
    <article className="doc-shell animate-in">
      <Breadcrumb current="FAQ" />

      <header className="doc-header">
        <h1 className="doc-title">
          Frequently Asked <span className="gradient-text">Questions</span>
        </h1>
        <p className="doc-subtitle">
          Quick answers covering video quality, FFmpeg 4K merging, watermark-free TikTok downloads,
          privacy, and troubleshooting.
        </p>
      </header>

      <div className="filter-pills" role="tablist" aria-label="Filter FAQ category">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={activeCat === cat}
            className={`filter-pill ${activeCat === cat ? 'is-active' : ''}`}
            onClick={() => {
              setActiveCat(cat);
              setOpenIdx(0);
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="faq-list">
        {visible.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className="faq-trigger"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              >
                <span>{item.q}</span>
                <ChevronDown size={17} className="faq-chevron" />
              </button>
              <div className="faq-body">
                <p className="faq-answer">{item.a}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="doc-cta-strip">
        <span>Still have a question or found a broken link?</span>
        <Link to="/contact" className="mini-gradient-btn">
          <span>Contact Support</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}

/* --------------------------------------------------------------------------
   About (/about)
   -------------------------------------------------------------------------- */
export function AboutPage() {
  const pillars = [
    {
      icon: Zap,
      title: 'Zero Clutter, Zero Pop-Ups',
      body: 'Most online downloader sites bury a single input box under deceptive ads and fake buttons. AllVideoSaver keeps the interface minimal, fast, and focused strictly on getting your file.',
    },
    {
      icon: Cpu,
      title: 'True Stream Quality & Muxing',
      body: 'Powered by Node.js, Express, yt-dlp, and FFmpeg. High-resolution adaptive video tracks (1080p60, 1440p, 4K) are cleanly muxed with audio rather than capped at blurry 360p.',
    },
    {
      icon: Lock,
      title: 'Privacy by Default',
      body: 'No accounts, no third-party ad trackers, no permanent media storage. Temporary server files are purged right after transfer and recent history lives purely inside your browser.',
    },
    {
      icon: ShieldCheck,
      title: 'Security Hardened',
      body: 'Strict domain allowlists, SSRF protection, sanitized RFC 5987 filenames, shell-free process spawning, and CDN-verified thumbnail proxying.',
    },
  ];

  return (
    <article className="doc-shell animate-in">
      <Breadcrumb current="About" />

      <header className="doc-header">
        <h1 className="doc-title">
          About <span className="gradient-text">AllVideoSaver</span>
        </h1>
        <p className="doc-subtitle">
          A clean, modern, full-stack JavaScript utility for saving your own and authorized public
          videos from YouTube, Instagram, Facebook, and TikTok.
        </p>
      </header>

      <div className="pillars-grid">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <section key={p.title} className="pillar-card">
              <div className="pillar-icon">
                <Icon size={18} />
              </div>
              <h2>{p.title}</h2>
              <p>{p.body}</p>
            </section>
          );
        })}
      </div>

      <section className="doc-card mt-24">
        <h2>Responsible Use</h2>
        <p>
          AllVideoSaver is built for creators backing up their own published work, educators archiving
          open-license material, and users downloading authorized public videos for offline viewing.
          We do not host or distribute media files. Please review our{' '}
          <Link to="/terms-of-service" className="inline-link">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link to="/dmca" className="inline-link">
            DMCA Policy
          </Link>{' '}
          for full compliance details.
        </p>
      </section>

      <div className="doc-cta-strip">
        <span className="inline-flex-gap">
          <Globe size={15} />
          Ready to download a video?
        </span>
        <Link to="/" className="mini-gradient-btn">
          <span>Open Downloader</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}

/* --------------------------------------------------------------------------
   Contact (/contact) — Wired to real POST /api/contact backend
   -------------------------------------------------------------------------- */
export function ContactPage({ onToast }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('support');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // hidden honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, topic, message, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not send your message. Please check the fields.');
        return;
      }
      setReceipt(data);
      setName('');
      setEmail('');
      setMessage('');
      onToast?.('Message sent successfully', 'success');
    } catch {
      setError('Unable to connect to the server. Please try again shortly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="doc-shell doc-narrow animate-in">
      <Breadcrumb current="Contact" />

      <header className="doc-header">
        <h1 className="doc-title">
          Contact <span className="gradient-text">AllVideoSaver</span>
        </h1>
        <p className="doc-subtitle">
          Report a broken link, share feedback, or send a privacy / DMCA inquiry. Before messaging,
          check our{' '}
          <Link to="/faq" className="inline-link">
            FAQ page
          </Link>
          .
        </p>
      </header>

      <div className="doc-card">
        {receipt ? (
          <div className="contact-success">
            <div className="contact-success-icon">
              <CheckCircle2 size={28} />
            </div>
            <h2>Message received</h2>
            <p>{receipt.message}</p>
            <div className="ticket-badge mono">Reference ID: {receipt.id}</div>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => setReceipt(null)}
            >
              Send another message
            </button>
          </div>
        ) : (
          <form className="contact-form" onSubmit={handleSubmit} noValidate>
            {/* Invisible honeypot against automated bots */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="sr-honeypot"
              aria-hidden="true"
            />

            <div className="form-row-2">
              <label className="field">
                <span>Name</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  maxLength={160}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            </div>

            <label className="field">
              <span>Topic</span>
              <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="support">Technical Support</option>
                <option value="bug">Report a Broken Link / Bug</option>
                <option value="feature">Feature Request</option>
                <option value="dmca">DMCA / Copyright Notice</option>
                <option value="privacy">Privacy / Data Inquiry</option>
                <option value="general">General Question</option>
              </select>
            </label>

            <label className="field">
              <span>Message</span>
              <textarea
                rows={5}
                required
                maxLength={2000}
                placeholder="Describe your question, issue, or include any relevant URLs…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="fetch-btn contact-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>Sending…</span>
                </>
              ) : (
                <>
                  <Send size={15} />
                  <span>Send Message</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </article>
  );
}

/* --------------------------------------------------------------------------
   Legal Docs (/privacy-policy, /terms-of-service, /dmca)
   -------------------------------------------------------------------------- */
export function LegalDocPage({ docId }) {
  const doc = LEGAL_DOCS[docId] || LEGAL_DOCS.privacy;

  return (
    <article className="doc-shell doc-narrow animate-in">
      <Breadcrumb current={doc.title} />

      <header className="doc-header">
        <div className="doc-updated mono">Last updated: {LAST_UPDATED}</div>
        <h1 className="doc-title">{doc.title}</h1>
        <p className="doc-subtitle">{doc.subtitle}</p>
      </header>

      <nav className="toc-box" aria-label="Table of contents">
        {doc.sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="toc-link">
            {s.heading}
          </a>
        ))}
      </nav>

      <div className="doc-card legal-body">
        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className="legal-section">
            <h2>{s.heading}</h2>
            {s.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        ))}
      </div>

      <div className="legal-crosslinks">
        <Link to="/privacy-policy" className={docId === 'privacy' ? 'is-current' : ''}>
          Privacy Policy
        </Link>
        <span>·</span>
        <Link to="/terms-of-service" className={docId === 'terms' ? 'is-current' : ''}>
          Terms of Service
        </Link>
        <span>·</span>
        <Link to="/dmca" className={docId === 'dmca' ? 'is-current' : ''}>
          DMCA Policy
        </Link>
        <span>·</span>
        <Link to="/contact">Contact Us</Link>
      </div>
    </article>
  );
}

/* --------------------------------------------------------------------------
   True 404 Page
   -------------------------------------------------------------------------- */
export function NotFoundPage() {
  return (
    <section className="notfound-shell animate-in">
      <div className="notfound-code mono gradient-text">404</div>
      <h1 className="notfound-title">Page not found</h1>
      <p className="notfound-desc">
        The URL you opened does not exist. Jump back to the downloader or pick a platform below.
      </p>
      <Link to="/" className="fetch-btn">
        <ArrowLeft size={16} />
        <span>Back to Downloader</span>
      </Link>
      <div className="notfound-links">
        {TOOL_NAV_ITEMS.map((t) => (
          <Link key={t.path} to={t.path} className="ghost-btn">
            {t.short}
          </Link>
        ))}
      </div>
    </section>
  );
}
