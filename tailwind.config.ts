import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Festive Tolaram Christmas Red primary palette
        forest: {
          DEFAULT: "var(--color-primary)",
          50: "#FEF2F2",
          100: "#FEE2E2",
          200: "#FECACA",
          300: "#FCA5A5",
          400: "#F87171",
          500: "#DC2626",
          600: "#B91C1C",
          700: "#991B1B",
          800: "#7F1D1D",
          900: "#450A0A",
        },
        cream: {
          DEFAULT: "var(--color-bg)",
          surface: "var(--color-surface)",
          beige: "var(--color-surface-alt)",
        },
        festive: {
          red: "var(--color-accent-red)",
          gold: "var(--color-accent-gold)",
          pine: "#166534",
        },
        ink: {
          DEFAULT: "var(--color-text-primary)",
          muted: "var(--color-text-secondary)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        soft: "0 4px 20px -2px rgba(153, 27, 27, 0.10)",
        elevated: "0 12px 32px -4px rgba(153, 27, 27, 0.18)",
        gold: "0 6px 24px -4px rgba(217, 155, 38, 0.42)",
      },
    },
  },
  plugins: [],
};

export default config;
