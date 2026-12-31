/** Two people on opposite banks, joined by one running stitch that is also a bridge. */
export function Logo({ size = 96, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 0.6} viewBox="0 0 120 72" fill="none" aria-hidden className={className} style={{ width: `${size / 17}rem`, height: 'auto' }}>
      <g data-module="blood"><circle cx="14" cy="22" r="9" fill="var(--m)" /><path d="M2 60c0-13 5-22 12-22s12 9 12 22z" fill="var(--m)" /></g>
      <g data-module="home"><circle cx="106" cy="22" r="9" fill="var(--m)" /><path d="M94 60c0-13 5-22 12-22s12 9 12 22z" fill="var(--m)" /></g>
      <g data-module="knowledge" stroke="var(--m)" strokeWidth="5" strokeLinecap="round">
        <path d="M31 47C42 23 78 23 89 47" pathLength="72.5" strokeDasharray="6.5 10" />
        <path d="M32 60H88" strokeDasharray="6.5 10" />
      </g>
    </svg>
  );
}
