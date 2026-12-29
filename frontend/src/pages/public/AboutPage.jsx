import { Link } from "react-router-dom";
import {
    ArrowRight,
    Building2,
    CalendarDays,
    CheckCircle2,
    Database,
    Layers3,
    Radio,
    ShieldCheck,
    Sparkles,
    Target,
    Users
} from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import Button from "../../components/Button";
import CtaBand from "../../components/CtaBand";
import FeatureCard from "../../components/FeatureCard";
import FloatCard from "../../components/FloatCard";
import GradientButton from "../../components/GradientButton";
import IconBadge from "../../components/IconBadge";
import SectionBadge from "../../components/SectionBadge";
import SectionHeading from "../../components/SectionHeading";
import StatsStrip from "../../components/StatsStrip";

/*
 * Optional local photos:
 * - frontend/src/assets/hero-crowd.jpg
 * - frontend/src/assets/venue-bg.jpg
 * Falls back to the featured expo cover, then an abstract gradient.
 */
const localHeroImages = import.meta.glob("../../assets/hero-crowd.jpg", {
    eager: true,
    query: "?url",
    import: "default"
});
const venueImages = import.meta.glob("../../assets/venue-bg.jpg", {
    eager: true,
    query: "?url",
    import: "default"
});
const localHeroImage = Object.values(localHeroImages)[0];
const venueImage = Object.values(venueImages)[0];

const features = [
    {
        title: "Role-based workspaces",
        description:
            "Dedicated dashboards for administrators, organizers, exhibitors and attendees with only the actions each role needs.",
        icon: Layers3,
        tint: "violet"
    },
    {
        title: "Live MongoDB analytics",
        description:
            "Every chart and statistic is computed from real database records using MongoDB aggregations — never mock data.",
        icon: Database,
        tint: "ice"
    },
    {
        title: "Real-time updates",
        description:
            "Authenticated Socket.IO channels deliver notifications and messages instantly to the right user and event rooms.",
        icon: Radio,
        tint: "pink"
    },
    {
        title: "Secure by design",
        description:
            "JWT authentication, token invalidation on logout, role authorization, sanitized input and privacy consent records.",
        icon: ShieldCheck,
        tint: "green"
    }
];

const steps = [
    {
        title: "Create the event",
        description: "An organizer creates and publishes an event."
    },
    {
        title: "Set the scene",
        description: "Halls, booths, speakers and sessions are configured."
    },
    {
        title: "Join in",
        description: "Exhibitors apply and reserve booths; attendees register and book sessions."
    },
    {
        title: "Stay on top",
        description: "Administrators monitor activity and resolve support requests."
    }
];

const qualityChecks = [
    "12 automated integration tests against an isolated database",
    "Ownership and role checks verified with real HTTP requests",
    "Responsive design tested across mobile, tablet and desktop layouts",
    "No production data modified during testing"
];

const AboutPage = () => {
    const {
        data: statsData,
        loading: statsLoading,
        error: statsError,
        run: reloadStats
    } = useAsync(() => http.get("/public/stats"), []);

    const { data: featuredData } = useAsync(() => http.get("/public/expos/featured?limit=1"), []);

    const stats = statsData?.stats || {};
    const heroImage =
        localHeroImage || venueImage || featuredData?.expos?.[0]?.bannerImage;

    const statItems = [
        { label: "Upcoming events", value: stats.upcomingExpos, icon: CalendarDays },
        { label: "Active participants", value: stats.totalAttendees, icon: Users },
        { label: "Partner organizations", value: stats.totalExhibitors, icon: Building2 },
        { label: "Live sessions", value: stats.totalSessions, icon: Radio }
    ];

    return (
        <>
            {/* Smaller light hero */}
            <section className="relative isolate overflow-hidden bg-grad-soft px-4 pb-20 pt-12 sm:px-6 lg:px-8">
                <div aria-hidden="true" className="absolute inset-0 bg-glow-violet" />
                <div aria-hidden="true" className="absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-pink/10 blur-3xl" />

                <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
                    <div className="max-w-2xl">
                        <SectionBadge>About EventSphere</SectionBadge>
                        <h1 className="mt-5 text-[clamp(36px,5vw,60px)] font-extrabold leading-[1.02] text-heading">
                            Built to make
                            <br />
                            <span className="text-gradient">exhibitions effortless</span>
                        </h1>
                        <p className="mt-5 max-w-xl text-base leading-relaxed text-text sm:text-lg">
                            EventSphere is a MERN-stack event management platform that connects
                            organizers, exhibitors and attendees across the full lifecycle of an
                            event — from planning and booth allocation to live session participation.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <GradientButton as={Link} to="/expos" icon={CalendarDays}>
                                Explore Events
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </GradientButton>
                            <Button as={Link} variant="outline" to="/contact">
                                Get in touch
                            </Button>
                        </div>
                    </div>

                    <div className="relative min-h-[320px] lg:min-h-[420px]">
                        <div className="absolute inset-y-0 left-0 w-full lg:right-[-8%] lg:w-[108%]">
                            {heroImage ? (
                                <img
                                    src={heroImage}
                                    alt="People connecting at an EventSphere event"
                                    loading="lazy"
                                    decoding="async"
                                    className="hero-photo-blob absolute inset-0 h-full w-full object-cover object-center shadow-card"
                                />
                            ) : (
                                <div className="hero-photo-blob absolute inset-0 bg-grad-brand" />
                            )}
                            <div className="hero-photo-blob hero-image-tint absolute inset-0" />
                            <div className="hero-photo-ring" aria-hidden="true" />
                        </div>
                        <div className="absolute left-0 top-[20%] hidden w-[240px] lg:block">
                            <FloatCard
                                icon={Sparkles}
                                title="One connected platform"
                                description="From first plan to final session"
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Our Mission */}
            <section className="bg-white px-4 py-16 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-5xl">
                    <div className="card p-7 sm:p-10">
                        <IconBadge icon={Target} size="lg" tone="gradient" />
                        <h2 className="mt-5 text-2xl font-extrabold text-heading sm:text-3xl">
                            Our Mission
                        </h2>
                        <p className="mt-3 max-w-3xl leading-relaxed text-text">
                            Make event management clear, connected and useful for everyone involved.
                            EventSphere replaces scattered spreadsheets and email threads with a
                            single workspace built around real event data.
                        </p>
                        <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                            {qualityChecks.map((item) => (
                                <li key={item} className="flex items-start gap-2.5 text-sm text-text">
                                    <CheckCircle2
                                        className="mt-0.5 h-4 w-4 shrink-0 text-royal"
                                        aria-hidden="true"
                                    />
                                    {item}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>

            {/* What we offer */}
            <section className="bg-ice px-4 py-16 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-7xl">
                    <SectionHeading
                        label="What we offer"
                        title="Built for every part of"
                        gradientWord="the event"
                        subtitle="The same tools that power the public pages, adapted to each role's workspace."
                        align="center"
                    />
                    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                        {features.map((feature) => (
                            <FeatureCard key={feature.title} {...feature} />
                        ))}
                    </div>
                </div>
            </section>

            {/* Real data strip */}
            <section className="relative bg-white px-4 py-16 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-[1200px]">
                    <StatsStrip
                        items={statItems}
                        loading={statsLoading}
                        error={statsError}
                        onRetry={reloadStats}
                    />
                </div>
            </section>

            {/* How it works */}
            <section className="bg-lavender/45 px-4 py-16 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-4xl">
                    <SectionHeading
                        label="How it works"
                        title="From idea to"
                        gradientWord="live event"
                        subtitle="A clear path from the first event draft to a fully managed live experience."
                        align="center"
                    />
                    <ol className="relative mt-12 space-y-8">
                        {steps.map((step, index) => (
                            <li key={step.title} className="relative flex gap-5">
                                {index < steps.length - 1 && (
                                    <span className="step-line" aria-hidden="true" />
                                )}
                                <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-grad-primary text-sm font-extrabold text-white shadow-pill">
                                    {index + 1}
                                </span>
                                <div className="min-w-0 pt-1">
                                    <h3 className="text-lg font-bold text-heading">{step.title}</h3>
                                    <p className="mt-1 leading-relaxed text-text">{step.description}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <CtaBand />
        </>
    );
};

export default AboutPage;