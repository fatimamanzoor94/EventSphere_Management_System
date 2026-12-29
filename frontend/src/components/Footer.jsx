import { useState } from "react";
import { Link } from "react-router-dom";
import { Facebook, Instagram, Linkedin, Send, Youtube } from "lucide-react";

import Logo from "./Logo";

const quickLinks = [
    { to: "/", label: "Home" },
    { to: "/expos", label: "Events" },
    { to: "/about", label: "About" },
    { to: "/contact", label: "Contact" }
];

const socialLinks = [
    { href: "https://www.linkedin.com", label: "LinkedIn", icon: Linkedin },
    { href: "https://www.instagram.com", label: "Instagram", icon: Instagram },
    { href: "https://www.youtube.com", label: "YouTube", icon: Youtube },
    { href: "https://www.facebook.com", label: "Facebook", icon: Facebook }
];

const Footer = () => {
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    const [isError, setIsError] = useState(false);

    const subscribe = (event) => {
        event.preventDefault();
        const value = email.trim();
        const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

        if (!isValid) {
            setIsError(true);
            setMessage("Please enter a valid email address.");
            return;
        }

        // TODO: wire this form to a newsletter endpoint once one exists.
        setIsError(false);
        setMessage("Thanks for subscribing!");
        setEmail("");
    };

    return (
        <footer className="relative overflow-hidden bg-[linear-gradient(180deg,#FBF7FF_0%,#F5EEFF_100%)] text-[#2B2850]">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden"
            >
                <svg
                    className="absolute bottom-0 left-0 h-24 w-full"
                    viewBox="0 0 1440 80"
                    preserveAspectRatio="none"
                    fill="#D9C2F5"
                    opacity="0.6"
                >
                    <path d="M0,64 C240,16 480,96 720,64 S1200,16 1440,64 L1440,80 L0,80 Z" />
                </svg>
                <svg
                    className="absolute bottom-0 right-0 h-28 w-full"
                    viewBox="0 0 1440 80"
                    preserveAspectRatio="none"
                    fill="#B794EE"
                    opacity="0.8"
                >
                    <path d="M0,64 C240,16 480,96 720,64 S1200,16 1440,64 L1440,80 L0,80 Z" />
                </svg>
            </div>

            <div className="relative z-10 mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-6 py-14 sm:px-6 lg:grid-cols-[1.4fr_1fr_1.2fr_1.6fr] lg:gap-10">
                <div className="min-w-0">
                    <Logo variant="dark" size="lg" showText />
                    <p className="mt-4 max-w-[280px] text-[15px] font-medium leading-[1.6] text-[#3F3D63]">
                        Discover, join, and stay updated on the most exciting events.
                    </p>
                </div>

                <div>
                    <h2 className="text-[16px] font-bold text-[#1E1654]">Quick Links</h2>
                    <ul className="mt-4 space-y-3">
                        {quickLinks.map((link) => (
                            <li key={link.to}>
                                <Link
                                    to={link.to}
                                    className="inline-block text-[15px] font-medium text-[#2B2850] transition duration-200 hover:text-[#6D3FF0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B3FE4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF7FF]"
                                >
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                <div>
                    <h2 className="text-[16px] font-bold text-[#1E1654]">Follow Us</h2>
                    <div className="mt-4 flex flex-nowrap gap-3">
                        {socialLinks.map((social) => {
                            const Icon = social.icon;
                            return (
                                <a
                                    key={social.label}
                                    href={social.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={social.label}
                                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,#A97FE8,#9A6DE0)] text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[linear-gradient(135deg,#7B4DD8,#6A3BD0)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B3FE4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF7FF]"
                                >
                                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                                </a>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <h2 className="text-[16px] font-bold text-[#1E1654]">Newsletter</h2>
                    <p className="mt-4 max-w-[320px] text-[14px] leading-relaxed text-[#3F3D63]">
                        Get event updates and opportunities directly in your inbox.
                    </p>
                    <form
                        onSubmit={subscribe}
                        className="relative mt-4 flex w-full items-center rounded-full bg-white p-0 focus-within:border-[#E6DAF8] focus-within:ring-2 focus-within:ring-[#7B3FE4] focus-within:ring-offset-2 focus-within:ring-offset-white"
                    >
                        <label htmlFor="newsletter-email" className="sr-only">
                            Email address
                        </label>
                        <input
                            id="newsletter-email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="Your email address"
                            className="h-12 w-full min-w-0 flex-1 rounded-full border-0 bg-transparent py-0 pl-5 pr-12 text-[15px] text-[#2B2850] outline-none shadow-none placeholder:text-[#8B87A3] focus:border-transparent"
                        />
                        <button
                            type="submit"
                            aria-label="Subscribe to newsletter"
                            className="absolute right-1 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-[linear-gradient(135deg,#7B3FE4,#5B2BB8)] p-0 text-white shadow-pill transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B3FE4] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                        >
                            <Send className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </form>
                    <p
                        className={`mt-2 text-[13px] ${isError ? "text-[#DC2626]" : "text-[#16A34A]"}`}
                        role="status"
                        aria-live="polite"
                    >
                        {message}
                    </p>
                </div>
            </div>

            <div className="relative z-10 border-t border-[#E1D4F7]">
                <div className="mx-auto max-w-[1200px] px-6 py-5 text-center">
                    <p className="text-[14px] font-medium text-[#2B2850]">
                        © 2026 EventSphere. All rights reserved.
                    </p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
