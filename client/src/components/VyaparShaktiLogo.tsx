import React from 'react';
import { useApp } from '../context/AppContext';
import { lt, UI_TEXT } from '../i18n/translations';

interface Props {
  compact?: boolean;
  inverted?: boolean;
}

/**
 * Original Vyapar Shakti (व्यापार शक्ति) brand logo combining:
 * - Small shop roof
 * - Growing plant representing development
 * - Subtle rupee symbol representing financial growth
 */
export const VyaparShaktiLogo: React.FC<Props> = ({ compact = false, inverted = false }) => {
  const { language } = useApp();

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 38 : 44}
        height={compact ? 38 : 44}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill={inverted ? '#FFF9EF' : '#176B45'} />
        <path
          d="M12 31L32 16L52 31"
          stroke={inverted ? '#176B45' : '#FFF9EF'}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 29V49C16 50.6569 17.3431 52 19 52H45C46.6569 52 48 50.6569 48 49V29"
          fill={inverted ? '#E5F2E9' : '#FFF9EF'}
          fillOpacity={inverted ? 1 : 0.14}
          stroke={inverted ? '#176B45' : '#FFF9EF'}
          strokeWidth="3"
        />
        <path d="M32 48V34" stroke="#F4A340" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M32 40C26.5 40 23 36.2 23 30.8C28.5 30.8 32 34.4 32 40Z" fill={inverted ? '#1E8556' : '#7ED4A0'} />
        <path d="M32 36C37.5 36 41 32.2 41 26.8C35.5 26.8 32 30.4 32 36Z" fill="#F4A340" />
        <text
          x="32"
          y="29"
          textAnchor="middle"
          fontFamily="sans-serif"
          fontWeight="800"
          fontSize="11.5"
          fill={inverted ? '#176B45' : '#FFF9EF'}
        >
          ₹
        </text>
      </svg>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`text-lg sm:text-xl font-extrabold tracking-tight ${
              inverted ? 'text-cream' : 'text-forest'
            }`}
          >
            {lt(UI_TEXT.brandName, language)}
          </div>
          <div
            className={`text-[11px] font-medium ${
              inverted ? 'text-forest-tint/90' : 'text-charcoal-muted'
            }`}
          >
            {language === 'en' ? 'व्यापार शक्ति' : 'Vyapar Shakti'}
          </div>
        </div>
      )}
    </div>
  );
};
