/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#2457D6',
        deepBlue: '#183B75',
        darkNavy: '#0F172A',
        tealAccent: '#0D9488',
        mainBg: '#F5F7FB',
        cardBg: '#FFFFFF',
        textPrimary: '#172033',
        textSecondary: '#667085',
        borderLight: '#E5EAF2',
        blueTint: '#EFF4FF',
        tealTint: '#F0FDFA',
        greenTint: '#DCFCE7',
        greenText: '#15803D',
        amberTint: '#FEF3C7',
        amberText: '#D97706',
        redTint: '#FEE2E2',
        redText: '#DC2626',
        slateTint: '#F1F5F9',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        btn: '12px',
        badge: '8px',
      },
    },
  },
  plugins: [],
};
