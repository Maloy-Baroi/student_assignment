import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FBFBF9',
        ink: '#16171A',
        muted: '#5F6470',
        line: '#E4E3DE',
        accent: '#1F3A5F',
        'accent-soft': '#EEF2F7',
        warn: '#B4690E',
        'warn-soft': '#FDF4E6',
        danger: '#9B2C2C',
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: { card: '6px' },
    },
  },
  plugins: [],
};

export default config;
