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
        forest: {
          DEFAULT: "var(--color-primary)",
          50: "#EEF5F2",
          100: "#D5E8E0",
          200: "#ACD1C2",
          300: "#7EB5A0",
          400: "#4F957A",
          500: "#397B60",
          600: "#2B604B",
          700: "#193E35",
          800: "#122E27",
          900: "#0B1E19",
        },
        cream: {
          DEFAULT: "var(--color-bg)",
          surface: "var(--color-surface)",
          beige: "var(--color-surface-alt)",
        },
        festive: {
          red: "var(--color-accent-red)",
          gold: "var(--color-accent-gold)",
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
        soft: "0 4px 20px -2px rgba(25, 62, 53, 0.08)",
        elevated: "0 12px 32px -4px rgba(25, 62, 53, 0.14)",
        gold: "0 6px 24px -4px rgba(212, 168, 93, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;

