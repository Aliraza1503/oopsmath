/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: 'var(--nr-surface)',
        'surface-alt': 'var(--nr-surface-alt)',
        'surface-soft': 'var(--nr-surface-soft)',
        line: 'var(--nr-border)',
        'line-strong': 'var(--nr-border-strong)',
        fg: 'var(--nr-text)',
        muted: 'var(--nr-text-muted)',
        subtle: 'var(--nr-text-subtle)',
        accent: 'var(--nr-accent)',
        'accent-soft': 'var(--nr-accent-soft)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: 'var(--nr-shadow-card)',
        dock: 'var(--nr-shadow-dock)',
      },
    },
  },
  plugins: [],
};
