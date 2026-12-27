/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0f7ff",
          100: "#e0effe",
          200: "#bae0fd",
          300: "#7cc8fb",
          400: "#36abf7",
          500: "#0c8ee9",
          600: "#0170c7",
          700: "#025aa1",
          800: "#064d85",
          900: "#0a416e",
          950: "#072948",
        },
        ocean: {
          900: "#0b1528",
          800: "#13233f",
          700: "#1d3557",
        },
        coral: {
          500: "#ff6b6b",
          600: "#ee5253",
        },
        emerald: {
          500: "#10b981",
          600: "#059669",
        }
      },
      fontFamily: {
        sans: ["Inter", "Plus Jakarta Sans", "sans-serif"],
      },
      boxShadow: {
        glass: "0 8px 32px 0 rgba(0, 0, 0, 0.08)",
        "glass-dark": "0 8px 32px 0 rgba(0, 0, 0, 0.37)",
      }
    },
  },
  plugins: [],
}
