/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0FDFA',
          500: '#0D9488',
          600: '#0F766E',
        },
        success: {
          50: '#F0FDF4',
          500: '#15803D',
          600: '#15803D',
        },
        danger: {
          50: '#FEF2F2',
          500: '#B91C1C',
          600: '#B91C1C',
        },
        warning: {
          50: '#FFFBEB',
          500: '#B45309',
          600: '#B45309',
        },
        info: {
          50: '#EFF6FF',
          600: '#1D4ED8',
        },
        neutral: {
          50: '#F6F7F9',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          700: '#475569',
          800: '#1E293B',
          900: '#0F172A',
        },
        muted: '#94A3B8',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        xs: ['11px', { lineHeight: '1.4' }],
        sm: ['12px', { lineHeight: '1.4' }],
        md: ['14px', { lineHeight: '1.5' }],
        lg: ['16px', { lineHeight: '1.4' }],
        xl: ['20px', { lineHeight: '1.3' }],
        '2xl': ['28px', { lineHeight: '1.2' }],
      },
      borderRadius: {
        sm: '8px',
        md: '10px',
        lg: '10px',
        full: '999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(15, 23, 42, 0.06)',
        md: '0 4px 12px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
