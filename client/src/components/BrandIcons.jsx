import React from 'react';

export function BrandLogo({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="avsLogoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="45%" stopColor="#A855F7" />
          <stop offset="78%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#avsLogoGrad)" />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      {/* Clean download arrow + save tray */}
      <path
        d="M20 10.5V23.5M20 23.5L14.2 17.8M20 23.5L25.8 17.8"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 25.5V27.2C11.5 28.47 12.53 29.5 13.8 29.5H26.2C27.47 29.5 28.5 28.47 28.5 27.2V25.5"
        stroke="#FFFFFF"
        strokeOpacity="0.95"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function YouTubeIcon({ size = 18, colored = false, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M23.04 7.2a2.95 2.95 0 0 0-2.08-2.09C19.12 4.62 12 4.62 12 4.62s-7.12 0-8.96.49A2.95 2.95 0 0 0 .96 7.2C.48 9.05.48 12 .48 12s0 2.95.48 4.8a2.95 2.95 0 0 0 2.08 2.09c1.84.49 8.96.49 8.96.49s7.12 0 8.96-.49a2.95 2.95 0 0 0 2.08-2.09c.48-1.85.48-4.8.48-4.8s0-2.95-.48-4.8Z"
        fill={colored ? '#FF0033' : 'currentColor'}
      />
      <path d="M9.75 15.14 15.4 12 9.75 8.86v6.28Z" fill={colored ? '#FFFFFF' : 'var(--icon-cutout, #07080f)'} />
    </svg>
  );
}

export function InstagramIcon({ size = 18, colored = false, className = '' }) {
  const gradId = React.useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {colored && (
        <defs>
          <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="10%" stopColor="#fdf497" />
            <stop offset="45%" stopColor="#fd5949" />
            <stop offset="65%" stopColor="#d6249f" />
            <stop offset="95%" stopColor="#285AEB" />
          </radialGradient>
        </defs>
      )}
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="6"
        fill={colored ? `url(#${gradId})` : 'none'}
        stroke={colored ? 'none' : 'currentColor'}
        strokeWidth="2"
      />
      <circle cx="12" cy="12" r="4.3" stroke={colored ? '#FFFFFF' : 'currentColor'} strokeWidth="2" />
      <circle cx="17.4" cy="6.6" r="1.25" fill={colored ? '#FFFFFF' : 'currentColor'} />
    </svg>
  );
}

export function FacebookIcon({ size = 18, colored = false, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.2" fill={colored ? '#1877F2' : 'currentColor'} />
      <path
        d="M15.45 15.05 15.9 12.1h-2.8v-1.92c0-.8.4-1.58 1.66-1.58h1.28V6.1s-1.16-.2-2.27-.2c-2.32 0-3.84 1.4-3.84 3.96v2.24H7.35v2.95h2.58v7.05a10.4 10.4 0 0 0 3.17 0v-7.05h2.35Z"
        fill={colored ? '#FFFFFF' : 'var(--icon-cutout, #07080f)'}
      />
    </svg>
  );
}

export function TikTokIcon({ size = 18, colored = false, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {colored ? (
        <>
          <path
            d="M16.95 6.4A4.6 4.6 0 0 1 14.3 2.5h-2.9v12.3a2.6 2.6 0 1 1-1.8-2.47V9.36a5.55 5.55 0 1 0 4.7 5.49V8.65a7.45 7.45 0 0 0 4.35 1.4V7.16c-.6 0-1.18-.27-1.7-.76Z"
            fill="#00F2EA"
            transform="translate(-0.85, -0.55)"
          />
          <path
            d="M16.95 6.4A4.6 4.6 0 0 1 14.3 2.5h-2.9v12.3a2.6 2.6 0 1 1-1.8-2.47V9.36a5.55 5.55 0 1 0 4.7 5.49V8.65a7.45 7.45 0 0 0 4.35 1.4V7.16c-.6 0-1.18-.27-1.7-.76Z"
            fill="#FF0050"
            transform="translate(0.85, 0.55)"
          />
          <path
            d="M16.95 6.4A4.6 4.6 0 0 1 14.3 2.5h-2.9v12.3a2.6 2.6 0 1 1-1.8-2.47V9.36a5.55 5.55 0 1 0 4.7 5.49V8.65a7.45 7.45 0 0 0 4.35 1.4V7.16c-.6 0-1.18-.27-1.7-.76Z"
            fill="var(--tiktok-core, #FFFFFF)"
          />
        </>
      ) : (
        <path
          d="M16.95 6.4A4.6 4.6 0 0 1 14.3 2.5h-2.9v12.3a2.6 2.6 0 1 1-1.8-2.47V9.36a5.55 5.55 0 1 0 4.7 5.49V8.65a7.45 7.45 0 0 0 4.35 1.4V7.16c-.6 0-1.18-.27-1.7-.76Z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

export function PlatformIcon({ platform, size = 18, colored = true, className = '' }) {
  switch (platform) {
    case 'youtube':
      return <YouTubeIcon size={size} colored={colored} className={className} />;
    case 'instagram':
      return <InstagramIcon size={size} colored={colored} className={className} />;
    case 'facebook':
      return <FacebookIcon size={size} colored={colored} className={className} />;
    case 'tiktok':
      return <TikTokIcon size={size} colored={colored} className={className} />;
    default:
      return null;
  }
}
