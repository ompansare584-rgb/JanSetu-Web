interface JanSetuLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'emblem' | 'full';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<JanSetuLogoProps['size']>, string> = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-9 h-9 rounded-lg',
  lg: 'w-[52px] h-[52px] rounded-[14px]',
  xl: 'w-16 h-16 rounded-2xl',
};

/**
 * Brand logo for JanSetu 2.0.
 * - `full`: Official `/assets/ic_jansetu_logo.jpg` artwork cleanly framed without mismatched padding.
 * - `emblem`: Crisp vector mark of the JanSetu bridge, citizens, and city skyline for compact bars/sidebars.
 */
export function JanSetuLogo({
  size = 'sm',
  variant = 'emblem',
  className = '',
}: JanSetuLogoProps) {
  const boxClass = SIZE_CLASSES[size];

  if (variant === 'full') {
    return (
      <div
        className={`${boxClass} bg-[#081D36] flex items-center justify-center overflow-hidden shrink-0 ring-1 ring-borderLight shadow-sm ${className}`}
      >
        <img
          src="/assets/ic_jansetu_logo.jpg"
          alt="JanSetu Logo"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} bg-[#081D36] flex items-center justify-center overflow-hidden shrink-0 ring-1 ring-white/15 shadow-sm ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="JanSetu Logo"
        className="w-[82%] h-[82%]"
      >
        {/* Citizens on the left */}
        <circle cx="15" cy="21" r="2.7" fill="#FFFFFF" />
        <path
          d="M11 29C11 26.5 12.8 25 15 25C17.2 25 19 26.5 19 29V33H11V29Z"
          fill="#FFFFFF"
        />
        <circle cx="9.5" cy="23.5" r="2" fill="#FFFFFF" opacity="0.9" />
        <path
          d="M6.5 30C6.5 28.2 7.8 27 9.5 27C10.5 27 11.4 27.4 12 28.1V33H6.5V30Z"
          fill="#FFFFFF"
          opacity="0.9"
        />
        <circle cx="20.5" cy="23.5" r="2" fill="#FFFFFF" opacity="0.9" />
        <path
          d="M18 28.1C18.6 27.4 19.5 27 20.5 27C22.2 27 23.5 28.2 23.5 30V33H18V28.1Z"
          fill="#FFFFFF"
          opacity="0.9"
        />

        {/* City skyline & tower on the right */}
        <path
          d="M39 33L41.5 20L44 33M39.8 28H43.2M40.3 24.5H42.7"
          stroke="#22D3EE"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="41.5" cy="18.5" r="1.4" fill="#22D3EE" />
        <rect x="45.5" y="23" width="4" height="12" rx="0.5" stroke="#22D3EE" strokeWidth="1.6" />
        <path
          d="M51 20L56.5 22.5V39H51V20Z"
          stroke="#22D3EE"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="53.5" y1="20.8" x2="53.5" y2="17" stroke="#22D3EE" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="53.5" cy="16.5" r="1.3" fill="#22D3EE" />
        <rect x="52.7" y="24.5" width="1.8" height="1.8" fill="#22D3EE" />
        <rect x="52.7" y="28" width="1.8" height="1.8" fill="#22D3EE" />

        {/* Bridge arch connecting citizens & city */}
        <path
          d="M10 47H18C20 38 25.5 33 32 33C38.5 33 44 38 46 47H54"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 47C18 35.5 24.5 28 32 28C39.5 28 46 35.5 49 47"
          stroke="#22D3EE"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M8 47L21 30C24.5 26 28.2 24.5 32 24.5C35.8 24.5 39.5 26 43 30L56 47"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.95"
        />

        {/* Digital circuit nodes on bridge */}
        <line x1="32" y1="24.5" x2="32" y2="18.5" stroke="#22D3EE" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="32" y1="18.5" x2="38" y2="18.5" stroke="#22D3EE" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="32" cy="24.5" r="2.1" fill="#22D3EE" />
        <circle cx="38" cy="18.5" r="2.1" fill="#22D3EE" />
        <circle cx="22.5" cy="28.5" r="1.8" fill="#FFFFFF" />
        <circle cx="15" cy="39" r="2" fill="#22D3EE" />
        <circle cx="47" cy="39" r="2" fill="#22D3EE" />
        <circle cx="55" cy="46.5" r="1.8" fill="#FFFFFF" />
      </svg>
    </div>
  );
}
