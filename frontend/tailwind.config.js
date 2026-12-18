/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: {
          950: '#050813',
          900: '#070b18',
          850: '#0a1020',
          800: '#0d1426',
          700: '#141d33',
          600: '#1c2742',
        },
        aqua: {
          300: '#67e8f9',
          400: '#22d3ee',
          500: '#06b6d4',
          600: '#0891b2',
        },
        violet: {
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(34,211,238,.12), 0 18px 50px -18px rgba(34,211,238,.35)',
        panel: '0 24px 60px -30px rgba(0,0,0,.75)',
      },
      backgroundImage: {
        'app-glow': 'radial-gradient(1200px 600px at 12% -5%, rgba(34,211,238,.14), transparent 60%), radial-gradient(900px 500px at 92% 0%, rgba(139,92,246,.14), transparent 55%)',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        pulseRing: { '0%': { transform: 'scale(.85)', opacity: '.7' }, '100%': { transform: 'scale(1.6)', opacity: '0' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2s ease-out infinite',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
}
