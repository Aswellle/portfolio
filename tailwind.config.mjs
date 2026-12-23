/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,ts,tsx}'],
  theme: {
    screens: {
      xs: '400px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    extend: {
      colors: {
        bg: {
          DEFAULT: '#F7F4EE',
          surface: '#FDFBF7',
          elevated: '#EFE9DF',
          muted: '#E7DFD2',
        },
        accent: {
          DEFAULT: '#B45309',
          hover: '#92400E',
          muted: 'rgba(180,83,9,0.10)',
        },
        border: {
          DEFAULT: '#DED5C6',
          strong: '#C9BEAB',
        },
        text: {
          DEFAULT: '#1F1B16',
          secondary: '#5E554A',
          muted: '#6E655A',
          dim: '#8A8072',
        },
        positive: '#15803D',
        negative: '#DC2626',
      },
      fontFamily: {
        sans: ['"Noto Sans SC"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,27,22,0.04)',
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      animation: {
        'fade-up': 'fadeUp 0.4s cubic-bezier(0.22,1,0.36,1) both',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
