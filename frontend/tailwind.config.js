/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        spotter: {
          dark: '#0d3d56',
          mid:  '#1a6b8a',
          light: '#2a9bc2',
        },
      },
    },
  },
  plugins: [],
}
