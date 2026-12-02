import type { Config } from "tailwindcss";
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        'basalt-950': 'var(--basalt-950)',
        'basalt-900': 'var(--basalt-900)',
        'cedar-800': 'var(--cedar-800)',
        'stone-700': 'var(--stone-700)',
        'stone-600': 'var(--stone-600)',
        'moss-500': 'var(--moss-500)',
        'moss-600': 'var(--moss-600)',
        'ember-500': 'var(--ember-500)',
        'ember-600': 'var(--ember-600)',
        'danger-500': 'var(--danger-500)',
        'info-400': 'var(--info-400)',
      },
    },
  },
  plugins: [],
};
export default config;