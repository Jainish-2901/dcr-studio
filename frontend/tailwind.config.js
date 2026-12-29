/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        maroon: {
          950: '#140306',
          900: '#24050A',
          800: '#3B0912',
          700: '#5C101C',
          600: '#7F1422',
        },
        gold: {
          200: '#FFF1C2',
          300: '#FFE08A',
          400: '#F5C451',
          500: '#D99E26',
          600: '#B87E14',
        },
      },
      fontFamily: {
        display: ['"Anek Gujarati"', '"Sora"', '"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Gujarati"', 'system-ui', 'sans-serif'],
        gujarati: ['"Noto Sans Gujarati"', '"Hind Vadodara"', '"Anek Gujarati"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
