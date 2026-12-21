export function FoxIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <path d="M14 10L25.5 22H38.5L50 10L53.5 31L32 54L10.5 31L14 10Z" fill="#FFFFFF" />
      <path d="M14 10L25.5 22L17 30L10.5 31L14 10Z" fill="rgba(255,255,255,0.78)" />
      <path d="M50 10L38.5 22L47 30L53.5 31L50 10Z" fill="rgba(255,255,255,0.78)" />
      <path d="M32 54L22 36L32 39.5L42 36L32 54Z" fill="rgba(255,255,255,0.62)" />
      <circle cx="24" cy="31" r="2.3" fill="currentColor" opacity="0.88" />
      <circle cx="40" cy="31" r="2.3" fill="currentColor" opacity="0.88" />
      <path d="M29.2 44.5H34.8L32 48.2L29.2 44.5Z" fill="currentColor" opacity="0.9" />
    </svg>
  );
}
