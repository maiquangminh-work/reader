import { useId } from 'react';

interface AmoreLogoProps {
  size?: number;
  className?: string;
}

export function AmoreLogo({ size = 22, className }: AmoreLogoProps) {
  const uid = useId().replace(/:/g, '');
  const sophieGradId = `amore-sophie-${uid}`;
  const lawrenceGradId = `amore-lawrence-${uid}`;
  const heartGradId = `amore-heart-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={sophieGradId}
          x1="9.5"
          y1="32"
          x2="20"
          y2="8.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#E06D97" />
          <stop offset="60%" stopColor="#F497B6" />
          <stop offset="100%" stopColor="#FFD2E2" />
        </linearGradient>
        <linearGradient
          id={lawrenceGradId}
          x1="20"
          y1="8.5"
          x2="30.5"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#CBE5FF" />
          <stop offset="45%" stopColor="#8AC4FF" />
          <stop offset="100%" stopColor="#4F96E6" />
        </linearGradient>
        <linearGradient
          id={heartGradId}
          x1="15.5"
          y1="24"
          x2="24.5"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFD8E7" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D4EAFF" />
        </linearGradient>
      </defs>

      {/* Left leg — Sophie (pastel pink) */}
      <path
        d="M9.8 31.8 L20 9.4"
        stroke={`url(#${sophieGradId})`}
        strokeWidth="4.4"
        strokeLinecap="round"
      />

      {/* Right leg — Lawrence (pastel sky blue) */}
      <path
        d="M20 9.4 L30.2 31.8"
        stroke={`url(#${lawrenceGradId})`}
        strokeWidth="4.4"
        strokeLinecap="round"
      />

      {/* Crisp heart nestled cleanly in the center of the A */}
      <path
        d="M20 29.2 C19.6 28.8 15.2 25.8 15.2 22.9 C15.2 21.1 16.5 19.8 18.1 19.8 C19 19.8 19.6 20.3 20 21.0 C20.4 20.3 21 19.8 21.9 19.8 C23.5 19.8 24.8 21.1 24.8 22.9 C24.8 25.8 20.4 28.8 20 29.2 Z"
        fill={`url(#${heartGradId})`}
      />
    </svg>
  );
}
