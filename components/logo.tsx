/**
 * Rootlist brand: a sprout above a soil line with roots below, plus the wordmark.
 * Colors match the theme tokens in app/globals.css (leaf, bark).
 */

export function SproutMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Leaves */}
      <path d="M16 13.5C11.6 13.6 8.3 10.8 7.6 6.2C12 5.9 15.4 8.7 16 13.5Z" fill="#3f6b3a" />
      <path d="M16 11.2C16.8 6.6 20.3 3.8 24.6 4.1C24.1 8.7 20.6 11.4 16 11.2Z" fill="#5f9150" />
      {/* Stem */}
      <path d="M16 19V10.5" stroke="#3f6b3a" strokeWidth="2.2" strokeLinecap="round" />
      {/* Soil line */}
      <path d="M8 19H24" stroke="#3b2f24" strokeWidth="2" strokeLinecap="round" />
      {/* Roots */}
      <path
        d="M16 19V26M16 21.6L12.6 25M16 22.6L19.8 26.2M16 26L14.4 28.4"
        stroke="#a0784f"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <SproutMark size={size} />
      <span className="text-xl font-bold tracking-tight text-leaf">Rootlist</span>
    </span>
  );
}
