import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Music2 } from 'lucide-react';
import { TOOL_NAV_ITEMS } from '../data/seoPages.js';
import { PlatformIcon } from './BrandIcons.jsx';
import { Link } from './Link.jsx';

export function ToolSeoContent({ path, data, breadcrumb }) {
  const [openFaq, setOpenFaq] = useState(0);
  if (!data) return null;

  const otherTools = TOOL_NAV_ITEMS.filter((t) => t.path !== path);

  return (
    <div className="seo-sections">
      {/* Highlights Strip */}
      <section className="seo-block" aria-label={`${breadcrumb} specifications`}>
        <div className="specs-grid">
          {data.highlights.map((h) => (
            <div key={h.label} className="spec-card">
              <div className="spec-label">{h.label}</div>
              <div className="spec-value">{h.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Step How To */}
      <section className="seo-block">
        <h2 className="seo-h2">How to use {breadcrumb}</h2>
        <div className="steps-grid">
          {data.steps.map((s, idx) => (
            <article key={s.title} className="step-card">
              <span className="step-num mono">0{idx + 1}</span>
              <h3 className="step-title">{s.title}</h3>
              <p className="step-body">{s.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Supported URL Patterns */}
      <section className="seo-block">
        <h2 className="seo-h2">Supported link formats</h2>
        <div className="url-examples-wrap">
          {data.urlExamples.map((ex) => (
            <code key={ex} className="url-example-chip mono">
              https://{ex}
            </code>
          ))}
        </div>
      </section>

      {/* Platform FAQ Accordion */}
      <section className="seo-block">
        <h2 className="seo-h2">{breadcrumb} FAQ</h2>
        <div className="faq-list">
          {data.faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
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
      </section>

      {/* Internal Cross-Links (Boosts SEO crawl depth) */}
      <section className="seo-block">
        <h2 className="seo-h2">More downloaders</h2>
        <div className="crosslink-grid">
          {otherTools.map((t) => (
            <Link key={t.path} to={t.path} className="crosslink-card">
              <span className="crosslink-icon">
                {t.platform === 'audio' ? (
                  <Music2 size={16} />
                ) : (
                  <PlatformIcon platform={t.platform} size={16} colored />
                )}
              </span>
              <span className="crosslink-label">{t.label}</span>
              <ChevronRight size={15} className="crosslink-arrow" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
