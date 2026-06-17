/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gst: {
          navy: "#0F2D52",      // Primary / Title
          green: "#1A6B3C",     // Matched / Eligible
          amber: "#D97706",     // Mismatches / Warnings
          red: "#DC2626",       // Blocked / Blunders
          bg: "#F8F9FA",        // App Background
          surface: "#FFFFFF",   // Cards / Containers
          border: "#E2E8F0"
        }
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      }
    },
  },
  plugins: [],
}
