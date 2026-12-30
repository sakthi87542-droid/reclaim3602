/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#051324',
          900: '#0A2540',
          800: '#10325A',
          700: '#174276',
        },
        electric: {
          500: '#2563EB',
          600: '#1D4ED8',
          400: '#3B82F6',
          300: '#60A5FA',
        },
        cyanaccent: {
          400: '#22D3EE',
          500: '#06B6D4',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px rgba(10, 37, 64, 0.06)',
        card: '0 4px 20px rgba(10, 37, 64, 0.05)',
        glow: '0 10px 35px rgba(37, 99, 235, 0.25)',
      },
    },
  },
  plugins: [],
};
