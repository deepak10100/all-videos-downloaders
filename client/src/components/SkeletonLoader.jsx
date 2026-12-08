import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

const STEPS = [
  'Validating URL & platform',
  'Extracting stream metadata',
  'Building HD & audio options',
];

export function SkeletonLoader({ platformName }) {
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setStep(0);
    setElapsed(0);
    const t1 = setTimeout(() => setStep(1), 450);
    const t2 = setTimeout(() => setStep(2), 1800);
    const tick = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearInterval(tick);
    };
  }, [platformName]);

  return (
    <div className="result-card skeleton-card animate-in" aria-live="polite" aria-busy="true">
      <div className="fetch-steps">
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <div key={label} className={`fetch-step ${done ? 'done' : active ? 'active' : ''}`}>
              {done ? (
                <CheckCircle2 size={15} />
              ) : active ? (
                <Loader2 size={15} className="spin" />
              ) : (
                <span className="step-circle" />
              )}
              <span>{label}</span>
            </div>
          );
        })}
      </div>

      {elapsed >= 7 && (
        <p className="fetch-slow-note">
          Still working ({elapsed}s)… first {platformName || 'video'} lookup on a cold cloud server
          can take 20–45s while solving verification. Next requests are cached &amp; faster.
        </p>
      )}

      <div className="result-grid">
        <div className="media-left">
          <div className="skel skel-thumb" />
          <div className="skel-row">
            <div className="skel skel-line w-45" />
            <div className="skel skel-line w-30" />
          </div>
          <div className="skel-row">
            <div className="skel skel-pill" />
            <div className="skel skel-pill" />
          </div>
        </div>
        <div className="media-right">
          <div className="skel skel-title" />
          <div className="skel skel-line w-60" />
          <div className="skel-tabs">
            <div className="skel skel-tab" />
            <div className="skel skel-tab" />
            <div className="skel skel-tab" />
          </div>
          <div className="skel skel-format" />
          <div className="skel skel-format" />
          <div className="skel skel-format" />
          <div className="skel skel-format" />
        </div>
      </div>
    </div>
  );
}
