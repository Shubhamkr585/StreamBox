/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#0f0f0f',
        surface: '#1e1e1e',
        'surface-hover': '#2a2a2a',
        primary: '#3b82f6',
        'primary-hover': '#2563eb',
        accent: '#ef4444',
      },
    },
  },
  plugins: [],
};
