import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        background: "#0D1110",
        foreground: "#E2E8F0",

        surface: "#151A19",
        surfaceHover: "#1C2322",

        border: "#1E2726",
        input: "#1E2726",
        ring: "#10B981",

        primary: {
          DEFAULT: "#10B981",
          foreground: "#0D1110",
        },

        secondary: {
          DEFAULT: "#1C2322",
          foreground: "#E2E8F0",
        },

        accent: {
          DEFAULT: "#F59E0B",
          foreground: "#0D1110",
        },

        destructive: {
          DEFAULT: "#EF4444",
          foreground: "#0D1110",
        },

        muted: {
          DEFAULT: "#2A3433",
          foreground: "#94A3B8",
        },

        popover: {
          DEFAULT: "#151A19",
          foreground: "#E2E8F0",
        },

        card: {
          DEFAULT: "#151A19",
          foreground: "#E2E8F0",
        },

        text: {
          DEFAULT: "#E2E8F0",
          muted: "#94A3B8",
        },
      },

      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },

      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },

      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        glow: {
          "0%": { boxShadow: "0 0 5px rgba(16,185,129,0.25)" },
          "100%": { boxShadow: "0 0 20px rgba(16,185,129,0.55)" },
        },
        fadeIn: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },

      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        glow: "glow 2s ease-in-out infinite alternate",
        fadeIn: "fadeIn 0.35s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
