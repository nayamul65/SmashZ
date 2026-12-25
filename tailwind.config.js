/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        surface: 'var(--color-surface)',
        line: 'var(--color-line)',
        ink: 'var(--color-ink)',
        muted: 'var(--color-muted)',
        emerald: {
          brand: 'var(--color-emerald)',
          soft: 'var(--color-emerald-soft)',
        },
        amber: {
          brand: 'var(--color-amber)',
          soft: 'var(--color-amber-soft)',
        },
        red: {
          brand: 'var(--color-red)',
          soft: 'var(--color-red-soft)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Barlow Condensed', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        btn: '12px',
        pill: '9999px',
      },
      spacing: {
        topbar: '56px',
        bottomnav: '64px',
      },
      fontSize: {
        'score-live': ['96px', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'screen-title': ['32px', { lineHeight: '1.05', letterSpacing: '0.01em' }],
        body: ['15px', { lineHeight: '1.45' }],
        label: ['11px', { lineHeight: '1.2', letterSpacing: '0.08em' }],
      },
    },
  },
  plugins: [],
};
