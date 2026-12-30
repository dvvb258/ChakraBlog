/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)'],
        editorial: ['var(--font-editorial)'],
      },
      colors: {
        // RGB channel CSS variables support Tailwind opacity modifiers (e.g. /20, /80).
        theme: {
          primary: 'rgb(var(--theme-primary) / <alpha-value>)',
          'primary-hover': 'rgb(var(--theme-primary-hover) / <alpha-value>)',
          'primary-ink': 'rgb(var(--theme-primary-ink) / <alpha-value>)',
          secondary: 'rgb(var(--theme-secondary) / <alpha-value>)',
          'secondary-hover': 'rgb(var(--theme-secondary-hover) / <alpha-value>)',
          accent: 'rgb(var(--theme-accent) / <alpha-value>)',
          surface: 'rgb(var(--theme-surface) / <alpha-value>)',
          'surface-hover': 'rgb(var(--theme-surface-hover) / <alpha-value>)',
          border: 'rgb(var(--theme-border) / <alpha-value>)',
          'border-hover': 'rgb(var(--theme-border-hover) / <alpha-value>)',
          text: 'rgb(var(--theme-text) / <alpha-value>)',
          muted: 'rgb(var(--theme-muted) / <alpha-value>)',
          bg: 'rgb(var(--theme-bg) / <alpha-value>)',
        },
      },
      boxShadow: {
        paper: '0 2px 0 rgba(0,0,0,0.03), 0 8px 24px -4px rgba(var(--theme-shadow-rgb), 0.1)',
        'paper-hover': '0 4px 0 rgba(0,0,0,0.05), 0 16px 32px -6px rgba(var(--theme-shadow-rgb), 0.18)',
      },
    },
  },
  plugins: [],
}
