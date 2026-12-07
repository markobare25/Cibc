import React from 'react';

interface ExnessLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  variant?: 'burgundy' | 'white';
}

/**
 * CIBCMARKETS Standalone Ribbon/Diamond Emblem Symbol.
 * Replaces old pill badges with the clean, standalone geometric folded ribbon emblem mark.
 * - On Burgundy/Header backgrounds (variant="white"): Right facet is crisp white, left facet is metallic silver, center diamond is transparent.
 * - On White/Light backgrounds (variant="burgundy"): Right facet is burgundy (#A81932), left facet is deep burgundy (#7D1225), center diamond is transparent.
 */
export const ExnessLogo: React.FC<ExnessLogoProps> = ({
  size = 'md',
  className = '',
  variant = 'burgundy',
}) => {
  const sizeMap: Record<string, string> = {
    xs: 'w-5 h-[17.5px]',
    sm: 'w-6 h-[21px]',
    md: 'w-7 h-[24.5px]',
    lg: 'w-9 h-[31.5px]',
    xl: 'w-12 h-[42px]',
  };

  const isWhite = variant === 'white';
  const rightFill = isWhite ? '#FFFFFF' : '#A81932';
  const leftFill = isWhite ? '#BFC1C5' : '#7D1225';

  return (
    <svg
      viewBox="0 0 230 202"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none transition-transform ${sizeMap[size] || sizeMap.md} ${className}`}
      aria-label="CIBCMARKETS Emblem"
    >
      {/* Left Chevron (Folded / Shaded Ribbon Facet) */}
      <path
        d="M 93 0
           L 114 36
           L 65 101
           L 114 165
           L 93 202
           L 74 202
           Q 65 202 59 195
           L 5 107
           Q 0 101 5 95
           L 59 7
           Q 65 0 74 0
           Z"
        fill={leftFill}
      />
      {/* Right Chevron (Front / Highlighted Ribbon Facet) */}
      <path
        d="M 93 0
           L 154 0
           Q 163 0 169 7
           L 225 95
           Q 230 101 225 107
           L 169 195
           Q 163 202 154 202
           L 93 202
           L 114 165
           L 159 101
           L 114 36
           Z"
        fill={rightFill}
      />
    </svg>
  );
};

export const CibcEmblem = ExnessLogo;
