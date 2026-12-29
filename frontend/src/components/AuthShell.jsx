import { Link } from "react-router-dom";
import Logo from "./Logo";

/*
 * Shared auth layout: light gradient wash with soft blobs and one centered
 * white card. All auth pages keep their own form state and validation.
 */
const AuthShell = ({ title, subtitle, children, footer }) => (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-grad-soft px-4 py-10 sm:px-6">
        <div aria-hidden="true" className="absolute inset-0 bg-glow-violet" />
        <div aria-hidden="true" className="absolute inset-0 bg-glow-pink" />

        <main className="relative w-full max-w-[460px] rounded-[20px] border border-line bg-white p-6 shadow-card sm:p-8">
            <div className="flex items-center justify-between gap-4">
                <Logo variant="dark" size="md" />
                <Link to="/" className="auth-link text-sm font-medium text-deep-blue hover:text-primary">
                    ← Back to site
                </Link>
            </div>

            <h1 className="mt-8 text-2xl font-extrabold text-heading sm:text-3xl">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-relaxed text-text">{subtitle}</p>}

            <div className="mt-8">{children}</div>
            {footer && (
                <div className="mt-7 text-center text-sm leading-relaxed text-text">{footer}</div>
            )}
        </main>
    </div>
);

export default AuthShell;
