import { Link } from "react-router-dom";
import { ArrowRight, Calendar } from "lucide-react";

/* Full-width gradient call-to-action band used on landing and About. */
const CtaBand = () => (
    <section
        className="relative isolate overflow-hidden px-4 py-16 text-white sm:px-6 sm:py-24"
        style={{
            background:
                "linear-gradient(100deg, #2A1465 0%, #3B1D86 30%, #6A3FB5 60%, #9B4FC8 80%, #C34FC0 100%)"
        }}
    >
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
                background:
                    "radial-gradient(circle at 80% 0%, rgba(255,255,255,0.10), transparent 60%)"
            }}
        />

        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden"
        >
            <svg
                className="absolute bottom-0 left-0 h-20 w-full"
                viewBox="0 0 1440 80"
                preserveAspectRatio="none"
                fill="rgba(255,255,255,0.06)"
            >
                <path d="M0,64 C240,16 480,96 720,64 S1200,16 1440,64 L1440,80 L0,80 Z" />
            </svg>
            <svg
                className="absolute bottom-0 right-0 h-28 w-full"
                viewBox="0 0 1440 80"
                preserveAspectRatio="none"
                fill="rgba(255,255,255,0.10)"
            >
                <path d="M0,64 C240,16 480,96 720,64 S1200,16 1440,64 L1440,80 L0,80 Z" />
            </svg>
        </div>

        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h2
                className="relative mx-auto max-w-4xl text-balance text-[clamp(28px,4.2vw,48px)] font-extrabold leading-[1.15] tracking-normal text-white"
                style={{ position: "relative" }}
            >
                Ready to be part of the next big{" "}
                <span className="relative inline-block align-middle">
                    <span className="relative">event</span>
                </span>
                ?{" "}
            </h2>

            <p className="mx-auto mt-4 max-w-[640px] text-center text-[clamp(15px,1.6vw,18px)] font-medium leading-[1.55] text-[#D9C7FF]">
                Be the first to know about updates, new events, and special opportunities.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
                <Link
                    to="/expos"
                    className="group inline-flex h-[52px] w-full max-w-[360px] items-center justify-center gap-2 rounded-full bg-white px-7 font-bold text-[#3B1D86] shadow-[0_10px_30px_rgba(0,0,0,0.20)] transition duration-200 hover:-translate-y-2 hover:shadow-[0_16px_40px_rgba(0,0,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3B1D86] sm:w-auto"
                >
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    Get Event Updates
                    <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden="true"
                    />
                </Link>
                <Link
                    to="/about"
                    className="inline-flex h-[52px] w-full max-w-[360px] items-center justify-center gap-2 rounded-full border border-white/65 bg-transparent px-7 font-semibold text-white transition duration-200 hover:bg-[rgba(255,255,255,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3B1D86] sm:w-auto"
                >
                    Learn More
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
            </div>
        </div>
    </section>
);

export default CtaBand;
