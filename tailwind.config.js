/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Full override: only the ARGON palette exists, no default Tailwind colors.
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      bg: '#07080A',
      surface: '#0D0F12',
      raised: '#12151A',
      line: 'rgba(255,255,255,0.08)',
      'line-strong': 'rgba(255,255,255,0.14)',
      ink: '#ECE7DD',
      muted: '#8B8780',
      gold: {
        DEFAULT: '#C9A96A',
        soft: 'rgba(201,169,106,0.14)',
        faint: 'rgba(201,169,106,0.07)',
      },
      attack: {
        DEFAULT: '#B5483F',
        soft: 'rgba(181,72,63,0.14)',
      },
    },
    fontFamily: {
      display: ['"Fraunces Variable"', 'Georgia', 'serif'],
      sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
      mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      brand: ['Michroma', '"Inter Variable"', 'sans-serif'],
    },
    extend: {
      transitionTimingFunction: {
        argon: 'cubic-bezier(.22,1,.36,1)',
      },
      boxShadow: {
        glow: '0 0 60px -12px rgba(201,169,106,0.35)',
        'glow-attack': '0 0 48px -14px rgba(181,72,63,0.45)',
      },
      animation: {
        shimmer: 'shimmer 1.6s ease-in-out infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(320%)' },
        },
      },
      screens: {
        xs: '360px',
      },
    },
  },
  plugins: [],
}
