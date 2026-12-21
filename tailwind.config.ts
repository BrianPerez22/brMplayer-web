/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Rubik"', 'ui-rounded', '"SF Pro Rounded"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        surface: 'var(--bg)',
        container: 'var(--card)',
        'container-high': 'var(--card-2)',
        fg: 'var(--fg)',
        mut: 'var(--mut)',
        acc: 'var(--acc)',
        'acc-soft': 'var(--acc-soft)',
        'on-acc': 'var(--on-acc)',
        sec: 'var(--sec)',
        ok: 'var(--ok)',
        warn: 'var(--warn)',
        err: 'var(--err)',
      },
      borderRadius: {
        card: '1.75rem',
        pill: '9999px',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.22, 1.35, 0.36, 1)',
        squish: 'cubic-bezier(0.3, 2.2, 0.5, 1)',
      },
    },
  },
  plugins: [],
};
