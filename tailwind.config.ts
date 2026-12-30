import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        carbon: '#0B0B0D',
        anthracite: '#18181B',
        silver: '#A1A1AA',
        racing: {
          DEFAULT: '#DC2626',
          hover: '#B91C1C',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
      },
      backgroundImage: {
        'cockpit-grid':
          'linear-gradient(to right, rgba(161, 161, 170, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(161, 161, 170, 0.05) 1px, transparent 1px)',
      },
      backgroundSize: {
        'cockpit-grid': '48px 48px',
      },
    },
  },
  plugins: [],
};

export default config;
