/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // لغة المنبّه والنوم: حدود خفيفة وزوايا مدوّرة كبيرة
      borderWidth: { DEFAULT: "1px" },
      borderRadius: { xl: "18px", "2xl": "26px", "3xl": "32px" },
      // خلفية bg-white تتبع لون السطح (تنقلب في الوضع الليلي)
      backgroundColor: { white: "rgb(var(--c-surface) / <alpha-value>)" },
      colors: {
        // سلّم slate وألوان التنبيه عبر متغيرات CSS (تنقلب في الوضع الليلي)
        slate: Object.fromEntries(
          [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((n) => [n, `rgb(var(--s${n}) / <alpha-value>)`]),
        ),
        red: {
          50: "rgb(var(--red50) / <alpha-value>)",
          200: "rgb(var(--red200) / <alpha-value>)",
          600: "rgb(var(--red600) / <alpha-value>)",
          900: "rgb(var(--red900) / <alpha-value>)",
        },
        amber: {
          50: "rgb(var(--amb50) / <alpha-value>)",
          100: "rgb(var(--amb100) / <alpha-value>)",
          200: "rgb(var(--amb200) / <alpha-value>)",
          300: "rgb(var(--amb300) / <alpha-value>)",
          900: "rgb(var(--amb900) / <alpha-value>)",
        },
        // الأنواع الأربعة: DEFAULT للّون الكامل، soft للخلفية الفاتحة، ink للنص الغامق
        hospital: {
          DEFAULT: "rgb(var(--c-hospital) / <alpha-value>)",
          soft: "rgb(var(--c-hospital-soft) / <alpha-value>)",
          ink: "rgb(var(--c-hospital-ink) / <alpha-value>)",
        },
        maxillo: {
          DEFAULT: "rgb(var(--c-maxillo) / <alpha-value>)",
          soft: "rgb(var(--c-maxillo-soft) / <alpha-value>)",
          ink: "rgb(var(--c-maxillo-ink) / <alpha-value>)",
        },
        private: {
          DEFAULT: "rgb(var(--c-private) / <alpha-value>)",
          soft: "rgb(var(--c-private-soft) / <alpha-value>)",
          ink: "rgb(var(--c-private-ink) / <alpha-value>)",
        },
        personal: {
          DEFAULT: "rgb(var(--c-personal) / <alpha-value>)",
          soft: "rgb(var(--c-personal-soft) / <alpha-value>)",
          ink: "rgb(var(--c-personal-ink) / <alpha-value>)",
        },
        w1: {
          DEFAULT: "rgb(var(--c-w1) / <alpha-value>)",
          soft: "rgb(var(--c-w1-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w1-ink) / <alpha-value>)",
        },
        w2: {
          DEFAULT: "rgb(var(--c-w2) / <alpha-value>)",
          soft: "rgb(var(--c-w2-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w2-ink) / <alpha-value>)",
        },
        w3: {
          DEFAULT: "rgb(var(--c-w3) / <alpha-value>)",
          soft: "rgb(var(--c-w3-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w3-ink) / <alpha-value>)",
        },
        w4: {
          DEFAULT: "rgb(var(--c-w4) / <alpha-value>)",
          soft: "rgb(var(--c-w4-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w4-ink) / <alpha-value>)",
        },
        w5: {
          DEFAULT: "rgb(var(--c-w5) / <alpha-value>)",
          soft: "rgb(var(--c-w5-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w5-ink) / <alpha-value>)",
        },
        w6: {
          DEFAULT: "rgb(var(--c-w6) / <alpha-value>)",
          soft: "rgb(var(--c-w6-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w6-ink) / <alpha-value>)",
        },
        w7: {
          DEFAULT: "rgb(var(--c-w7) / <alpha-value>)",
          soft: "rgb(var(--c-w7-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w7-ink) / <alpha-value>)",
        },
        w8: {
          DEFAULT: "rgb(var(--c-w8) / <alpha-value>)",
          soft: "rgb(var(--c-w8-soft) / <alpha-value>)",
          ink: "rgb(var(--c-w8-ink) / <alpha-value>)",
        },
        bg: "rgb(var(--c-bg) / <alpha-value>)",
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        ink: "rgb(var(--c-ink) / <alpha-value>)",
        danger: "rgb(var(--c-danger) / <alpha-value>)",
      },
      fontFamily: {
        cairo: ["Cairo_400Regular"],
        "cairo-semi": ["Cairo_600SemiBold"],
        "cairo-bold": ["Cairo_700Bold"],
      },
    },
  },
  plugins: [],
};
