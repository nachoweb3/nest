/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: { primary: "#0B0D12", secondary: "#141923", card: "#1A202C" },
        accent: { primary: "#8B7CFF", secondary: "#61C7FF" },
        success: "#40C99A",
        warning: "#F3B75E",
        danger: "#ED6B78",
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      borderRadius: { xl: "16px", "2xl": "20px", "3xl": "28px" },
    },
  },
  plugins: [],
};