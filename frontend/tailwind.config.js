/** @type {import('tailwindcss').Config} */
export default {
    content: ["./index.html", "./src/**/*.{js,jsx}"],
    theme: {
        extend: {
            colors: {
                /* New design tokens */
                midnight: "#15132D",
                royal: "#30245C",
                deep: {
                    blue: "#243B75"
                },
                "deep-blue": "#243B75",
                violet: {
                    DEFAULT: "#8064A8",
                    50: "#F7F4FA",
                    100: "#F0EAF7",
                    200: "#E3D8EE",
                    300: "#CDBBDF",
                    400: "#A98AC4",
                    500: "#8064A8",
                    600: "#6B5190",
                    700: "#554075",
                    800: "#40315B",
                    900: "#30245C"
                },
                pink: {
                    DEFAULT: "#D946A6",
                    50: "#FDF2F8",
                    100: "#FCE7F3",
                    200: "#F9CFE7",
                    300: "#F3A7D2",
                    400: "#E971BC",
                    500: "#D946A6",
                    600: "#B82E89",
                    700: "#92246C"
                },
                lavender: {
                    DEFAULT: "#F5EAF4",
                    100: "#F5EAF4",
                    200: "#EEDCEB",
                    300: "#E3CBE0"
                },
                ice: {
                    DEFAULT: "#EEF2FF",
                    100: "#EEF2FF",
                    200: "#E0E7FF"
                },
                primary: "#5B3FC4",
                "primary-action": "#5B3FC4",
                "primary-dark": "#4C35B8",
                "primary-600": "#4C35B8",
                "primary-300": "#A98AC4",
                "primary-100": "#F5EAF4",
                secondary: "#243B75",
                accent: "#D946A6",
                dark: "#15132D",
                "dark-700": "#30245C",
                heading: "#15132D",
                body: "#3B3857",
                text: "#3B3857",
                muted: "#6B6889",
                line: "#E4DDF0",
                border: "#E4DDF0",
                surface: "#FFFFFF",
                "surface-alt": "#EEF2FF",
                app: "#EEF2FF",
                "bg-soft": "#EEF2FF",
                "bg-lavender": "#F5EAF4",
                ink: {
                    DEFAULT: "#3B3857",
                    2: "#6B6889",
                    3: "#8B87A3"
                },
                success: "#16A34A",
                warning: "#F59E0B",
                danger: "#DC2626",
                info: "#243B75",
                accentred: "#B91C1C",
                star: "#FBBF24",
                "violet-soft": "#F5EAF4",
                "pink-soft": "#FCE7F3",
                "blue-soft": "#EEF2FF",
                "green-soft": "#E7F6ED",
                "orange-soft": "#FFF3E2",
                "success-soft": "#E7F6ED",
                "warning-soft": "#FFF3E2",
                "danger-soft": "#FDEAEA",
                footer: "#15132D",

                /* Compatibility aliases: old class names, new palette values. */
                brand: {
                    50: "#EEF2FF",
                    100: "#F5EAF4",
                    200: "#E4DDF0",
                    300: "#B7A3DB",
                    400: "#8064A8",
                    500: "#5B3FC4",
                    600: "#4C35B8",
                    700: "#30245C",
                    800: "#243B75",
                    900: "#15132D",
                    950: "#0F0D20"
                },
                navy: {
                    50: "#EEF2FF",
                    100: "#F5EAF4",
                    200: "#E4DDF0",
                    300: "#B7A3DB",
                    400: "#8064A8",
                    500: "#5B3FC4",
                    600: "#4C35B8",
                    700: "#40315B",
                    800: "#30245C",
                    900: "#15132D",
                    950: "#0F0D20"
                },
                steel: {
                    100: "#F5EAF4",
                    200: "#E4DDF0",
                    300: "#B7A3DB",
                    400: "#A98AC4",
                    500: "#8064A8",
                    600: "#5B3FC4",
                    700: "#30245C"
                },
                indigo: {
                    50: "#EEF2FF",
                    100: "#F5EAF4",
                    200: "#E4DDF0",
                    300: "#B7A3DB",
                    400: "#A98AC4",
                    500: "#8064A8",
                    600: "#5B3FC4",
                    700: "#4C35B8",
                    800: "#30245C",
                    900: "#15132D",
                    950: "#0F0D20"
                },
                purple: {
                    300: "#F3A7D2",
                    400: "#D946A6",
                    500: "#B82E89"
                },
                blue: {
                    50: "#F4F7FF",
                    100: "#EEF2FF",
                    200: "#E0E7FF",
                    300: "#B9C8EE",
                    400: "#5B7FD6",
                    500: "#5B7FD6",
                    600: "#243B75",
                    700: "#243B75",
                    800: "#1D2F5E",
                    900: "#15132D"
                },
                sky: {
                    50: "#F4F7FF",
                    100: "#EEF2FF",
                    200: "#E0E7FF",
                    300: "#B9C8EE",
                    400: "#5B7FD6",
                    500: "#5B7FD6",
                    600: "#243B75",
                    700: "#243B75",
                    800: "#1D2F5E",
                    900: "#15132D"
                },
                cyan: {
                    50: "#F4F7FF",
                    100: "#EEF2FF",
                    200: "#E0E7FF",
                    300: "#B9C8EE",
                    400: "#5B7FD6",
                    500: "#5B7FD6",
                    600: "#243B75",
                    700: "#243B75",
                    800: "#1D2F5E",
                    900: "#15132D"
                },
                slate: {
                    50: "#F8FAFF",
                    100: "#EEF2FF",
                    200: "#E4DDF0",
                    300: "#CDBBDF",
                    400: "#6B6889",
                    500: "#6B6889",
                    600: "#3B3857",
                    700: "#30245C",
                    800: "#15132D",
                    900: "#15132D"
                }
            },
            backgroundImage: {
                "grad-brand": "linear-gradient(90deg, #15132D 0%, #30245C 45%, #8064A8 75%, #D946A6 100%)",
                "grad-primary": "linear-gradient(135deg, #4C35B8 0%, #8064A8 55%, #D946A6 100%)",
                "grad-text": "linear-gradient(90deg, #5B3FC4 0%, #D946A6 100%)",
                "grad-text-light": "linear-gradient(90deg, #EADBFF 0%, #F3A7D2 100%)",
                "grad-soft": "linear-gradient(180deg, #EEF2FF 0%, #F5EAF4 100%)",
                "grad-hero-wash": "linear-gradient(100deg, rgba(238,242,255,0.98) 0%, rgba(245,234,244,0.92) 45%, rgba(128,100,168,0.15) 100%)",
                "glow-violet": "radial-gradient(circle at 82% 12%, rgba(128,100,168,0.28), transparent 45%)",
                "glow-pink": "radial-gradient(circle at 12% 88%, rgba(217,70,166,0.20), transparent 42%)",

                /* Legacy aliases used by existing components. */
                "brand-gradient": "linear-gradient(135deg, #4C35B8 0%, #8064A8 55%, #D946A6 100%)",
                "grad-secondary": "linear-gradient(135deg, #30245C 0%, #243B75 100%)",
                "grad-dark": "linear-gradient(90deg, #15132D 0%, #30245C 55%, #8064A8 100%)",
                "grad-caption": "linear-gradient(135deg, #30245C 0%, #8064A8 100%)",
                "hero-wash": "linear-gradient(100deg, rgba(238,242,255,0.98) 0%, rgba(245,234,244,0.92) 45%, rgba(128,100,168,0.15) 100%)"
            },
            fontFamily: {
                sans: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"]
            },
            boxShadow: {
                card: "0 10px 30px rgba(48,36,92,0.10)",
                panel: "0 10px 30px rgba(48,36,92,0.10)",
                soft: "0 6px 18px rgba(48,36,92,0.08)",
                lift: "0 16px 40px rgba(128,100,168,0.25)",
                glow: "0 16px 40px rgba(128,100,168,0.25)",
                pill: "0 8px 22px rgba(91,63,196,0.28)",
                modal: "0 24px 70px rgba(21,19,45,0.22)"
            },
            borderRadius: {
                panel: "20px",
                card: "16px",
                modal: "20px",
                field: "10px",
                nav: "30px"
            },
            transitionTimingFunction: {
                soft: "cubic-bezier(0.22, 1, 0.36, 1)"
            },
            transitionDuration: {
                250: "250ms"
            },
            zIndex: {
                sidebar: "40",
                topbar: "50",
                dropdown: "60",
                overlay: "1000",
                toast: "1100"
            },
            keyframes: {
                "modal-in": {
                    "0%": { opacity: "0", transform: "translateY(10px) scale(0.97)" },
                    "100%": { opacity: "1", transform: "translateY(0) scale(1)" }
                },
                "fade-in": {
                    "0%": { opacity: "0" },
                    "100%": { opacity: "1" }
                },
                float: {
                    "0%, 100%": { transform: "translateY(0)" },
                    "50%": { transform: "translateY(-6px)" }
                }
            },
            animation: {
                "modal-in": "modal-in 220ms cubic-bezier(0.22, 1, 0.36, 1)",
                "fade-in": "fade-in 180ms ease-out",
                float: "float 4s ease-in-out infinite"
            }
        }
    },
    plugins: []
};
