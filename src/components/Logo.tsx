export default function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id="kcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#14b8a6" /><stop offset="1" stopColor="#0f5f58" /></linearGradient></defs>
      <rect width="64" height="64" rx="16" fill="url(#kcg)" />
      <path d="M18 14h24a4 4 0 0 1 4 4v32l-16-9-16 9V18a4 4 0 0 1 4-4z" fill="#fff" />
      <circle cx="41" cy="38" r="9" fill="#f59e0b" stroke="#fff" strokeWidth="3" />
      <path d="M47.5 44.5 54 51" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
