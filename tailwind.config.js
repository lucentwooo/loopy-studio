/** @type {import('tailwindcss').Config} */
// Colours are CSS variables (RGB channels) set in web/src/index.css for :root (light) and .dark, so every
// token, including the n-* neutral scale, flips with the theme and still supports /opacity modifiers.
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const NEUTRALS = ['25', '50', '75', '100', '150', '200', '250', '300', '400', '450', '500', '550', '600', '700', '750', '800', '900', '950'];

export default {
  darkMode: 'class',
  content: ['./web/index.html', './web/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        side: v('side'), ink: v('ink'), mute: v('mute'), line: v('line'), pill: v('pill'), chip: v('chip'), soft: v('soft'), hover: v('hover'),
        btn: v('btn'), 'btn-hover': v('btn-hover'), 'on-btn': v('on-btn'), off: v('off'), trial: v('trial'), guide: v('guide'),
        surface: v('surface'), raised: v('raised'), field: v('field'),
        n: Object.fromEntries(NEUTRALS.map((k) => [k, v(`n${k}`)])),
      },
      fontFamily: { sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'system-ui', 'sans-serif'] },
      boxShadow: { composer: 'var(--shadow-composer)', pop: 'var(--shadow-pop)' },
      borderRadius: { composer: '24px' },
    },
  },
  plugins: [],
};
