export default function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="neroma-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#neroma-logo-g)" />
      <path d="M12 28V12h3.6l8.8 11.2V12H28v16h-3.6L15.6 16.8V28z" fill="#fff" />
    </svg>
  );
}
