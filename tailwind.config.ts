import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172d2a",
        canvas: "#f6f7f5",
        brand: "#167d70",
      },
    },
  },
  plugins: [],
};

export default config;
