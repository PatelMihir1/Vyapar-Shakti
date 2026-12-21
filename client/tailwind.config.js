/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#176B45',
          dark: '#104E32',
          light: '#1E8556',
          tint: '#E5F2E9',
        },
        cream: {
          DEFAULT: '#FFF9EF',
          deep: '#F7ECD9',
        },
        saffron: {
          DEFAULT: '#F4A340',
          dark: '#D9851E',
          light: '#FDE8C8',
        },
        charcoal: {
          DEFAULT: '#26332B',
          muted: '#526358',
        },
        offwhite: '#FAFAF6',
      },
      fontFamily: {
        sans: [
          '"Noto Sans Devanagari"',
          '"Noto Sans Gujarati"',
          'Poppins',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
        display: [
          'Poppins',
          '"Noto Sans Devanagari"',
          '"Noto Sans Gujarati"',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 6px 24px -6px rgba(23, 107, 69, 0.12)',
        card: '0 10px 30px -10px rgba(38, 51, 43, 0.10)',
        lift: '0 16px 38px -12px rgba(23, 107, 69, 0.20)',
      },
      borderRadius: {
        '2xl': '1.15rem',
        '3xl': '1.5rem',
      },
      animation: {
        'float-slow': 'floatSlow 5s ease-in-out infinite',
        'float-delayed': 'floatSlow 6s ease-in-out 1.4s infinite',
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        pulseSoft: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(244, 163, 64, 0.45)' },
          '50%': { boxShadow: '0 0 0 12px rgba(244, 163, 64, 0)' },
        },
      },
    },
  },
  plugins: [],
};
