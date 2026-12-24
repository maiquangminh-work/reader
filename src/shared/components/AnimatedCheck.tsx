import type { CSSProperties } from 'react';

interface AnimatedCheckProps {
  checked: boolean;
  size?: number;
  className?: string;
}

export function AnimatedCheck({
  checked,
  size = 18,
  className,
}: AnimatedCheckProps) {
  const style: CSSProperties = {
    display: 'block',
    transform: checked ? 'scale(1)' : 'scale(0.94)',
    transition: 'transform 160ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1))',
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <circle
        cx="9"
        cy="9"
        r="7.5"
        fill={checked ? 'var(--rose-accent)' : 'transparent'}
        stroke={checked ? 'var(--rose-accent)' : 'currentColor'}
        strokeWidth="1.5"
        style={{
          transition:
            'fill 160ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)), stroke 160ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1))',
        }}
      />
      <path
        d="M5.5 9.2L7.9 11.6L12.6 6.8"
        stroke="var(--rose-ink-on-accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="16"
        strokeDashoffset={checked ? 0 : 16}
        style={{
          transition:
            'stroke-dashoffset 180ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1))',
        }}
      />
    </svg>
  );
}
