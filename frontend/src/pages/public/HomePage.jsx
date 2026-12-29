import { Link } from "react-router-dom";
import {
    ArrowRight,
    Building2,
    CalendarDays,
    PlayCircle,
    Presentation,
    Sparkles,
    Trophy,
    Users,
    Zap
} from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import Button from "../../components/Button";
import CtaBand from "../../components/CtaBand";
import EventCard from "../../components/EventCard";
import FeatureCard from "../../components/FeatureCard";
import FloatCard from "../../components/FloatCard";
import GradientButton from "../../components/GradientButton";
import Loading from "../../components/Loading";
import SectionHeading from "../../components/SectionHeading";
import SectionBadge from "../../components/SectionBadge";
import StatsStrip from "../../components/StatsStrip";
import TestimonialSlider from "../../components/TestimonialSlider";
import { ErrorState } from "../../components/Ui";
import testimonials from "../../data/testimonials";
import heroImage from "../../assets/images/hero-expo.jpg";

/*
 * The home hero uses a fixed branding photo and must never depend on
 * organizer-uploaded expo banners. venue-bg.jpg is optional for the
 * faded Our Events background.
 */
const venueImages = import.meta.glob("../../assets/venue-bg.jpg", {
    eager: true,
    query: "?url",
    import: "default"
});

const venueImage = Object.values(venueImages)[0];

const heroFloatCards = [
    { title: "Manage Events Easily", description: "Plan every detail", icon: CalendarDays, delay: "0s" },
    { title: "Connect with Community", description: "Meet the right people", icon: Users, delay: "0.8s" },
    { title: "Create Unforgettable Moments", description: "Make it memorable", icon: Trophy, delay: "1.6s" }
];

const features = [
    {
        title: "Manage Events",
        description:
            "Create events, publish agendas and keep halls, booths and sessions in one workspace.",
        icon: CalendarDays,
        tint: "violet"
    },
    {
        title: "Connect Exhibitors",
        description:
            "Bring exhibitors and attendees together with applications, profiles and reservations.",
        icon: Users,
        tint: "ice"
    },
    {
        title: "Explore Opportunities",
        description:
            "Discover sessions, speakers and booths worth visiting before the doors open.",
        icon: Trophy,
        tint: "pink"
    },
    {
        title: "Real-Time Updates",
        description:
            "Socket-powered notifications keep organizers, exhibitors and visitors in sync.",
        icon: Zap,
        tint: "green"
    }
];

const Sparkle = ({ className = "" }) => (
    <svg viewBox="0 0 24 24" className={`sparkle ${className}`} aria-hidden="true">
        <path
            d="M12 0c1.4 7.3 3.7 9.6 12 12-8.3 2.4-10.6 4.7-12 12C10.6 16.7 8.3 14.4 0 12 8.3 9.6 10.6 7.3 12 0Z"
            fill="currentColor"
        />
    </svg>
);

const HomePage = () => {
    const {
        data: statsData,
        loading: statsLoading,
        error: statsError,
        run: reloadStats
    } = useAsync(() => http.get("/public/stats"), []);

    const {
        data: featuredData,
        loading: featuredLoading,
        error: featuredError,
        run: reloadFeatured
    } = useAsync(() => http.get("/public/expos/featured?limit=4"), []);

    const stats = statsData?.stats || {};
    const featured = featuredData?.expos || [];

    const statItems = [
        { label: "Upcoming events", value: stats.upcomingExpos, icon: CalendarDays },
        { label: "Active participants", value: stats.totalAttendees, icon: Users },
        { label: "Partner organizations", value: stats.totalExhibitors, icon: Building2 },
        { label: "Live sessions", value: stats.totalSessions, icon: Presentation }
    ];

    const scrollToFeatures = () => {
        // TODO: replace with a real demo video/modal if one is added later.
        document.getElementById("features")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return (
        <div className="overflow-x-hidden">
            {/* C2 — Light hero with organic photo and floating cards */}
            <section className="relative isolate overflow-visible bg-grad-soft pb-32 pt-8 sm:pt-12">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="absolute inset-0 bg-grad-hero-wash" />
                    <div className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-violet/15 blur-3xl" />
                    <div className="absolute right-1/3 top-0 h-56 w-56 rounded-full bg-pink/10 blur-3xl" />
                    <svg
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-10 left-0 h-full w-full text-violet/10"
                        viewBox="0 0 1440 220"
                        fill="none"
                    >
                        <path d="M-40 180C260 60 520 210 820 110s420-10 660-130" stroke="currentColor" strokeWidth="2" />
                        <path d="M-40 215C260 95 540 245 840 145s420-10 660-130" stroke="currentColor" strokeWidth="2" />
                    </svg>
                </div>

                <div className="relative mx-auto grid min-h-[620px] max-w-7xl items-center gap-10 px-4 sm:px-6 lg:min-h-[680px] lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:px-8">
                    <div className="max-w-2xl">
                        <SectionBadge>Plan • Organize • Celebrate</SectionBadge>

                        <h1 className="mt-6 text-[clamp(44px,7vw,84px)] font-extrabold leading-[0.95] text-heading">
                            <span className="block">
                                Event<span className="text-gradient">Sphere</span>
                            </span>
                            <span className="mt-2 block text-[clamp(32px,4.5vw,56px)] leading-[1.05]">
                                Management System
                            </span>
                        </h1>

                        <p className="mt-8 max-w-[560px] text-[clamp(17px,1.6vw,20px)] font-medium leading-[1.65] text-royal">
                            Discover, organize and manage amazing events with ease. Your one-stop
                            platform for events, conferences, and more!
                        </p>

                        <div className="mt-8 flex flex-wrap gap-3">
                            <GradientButton as={Link} to="/expos" icon={CalendarDays}>
                                Explore Events
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </GradientButton>
                            <Button variant="outline" icon={PlayCircle} onClick={scrollToFeatures}>
                                Watch Demo
                            </Button>
                        </div>

                        <div aria-hidden="true" className="mt-9 hidden items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-royal lg:flex">
                            <Sparkle className="h-4 w-4 text-pink" />
                            Built for organizers, exhibitors and attendees
                        </div>
                    </div>

                    <div className="relative lg:min-h-[560px]">
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[32px] sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-[-10%] lg:aspect-auto lg:h-auto lg:w-[112%] lg:overflow-visible lg:rounded-none">
                            {heroImage ? (
                                <img
                                    src={heroImage}
                                    alt="Visitors and exhibitors at a busy EventSphere event"
                                    loading="eager"
                                    decoding="async"
                                    fetchpriority="high"
                                    width={1600}
                                    height={900}
                                    className="hero-photo-blob absolute inset-0 h-full w-full object-cover object-center shadow-card"
                                />
                            ) : (
                                <div className="hero-photo-blob absolute inset-0 bg-grad-brand" />
                            )}
                            <div className="hero-photo-blob hero-image-tint absolute inset-0" />
                            <div className="hero-photo-ring" aria-hidden="true" />
                        </div>

                        <Sparkle className="absolute left-[6%] top-[12%] hidden h-6 w-6 text-pink lg:block" />
                        <Sparkle className="absolute left-[22%] bottom-[10%] hidden h-4 w-4 text-violet lg:block" />

                        <div className="mt-4 flex flex-col gap-3 lg:absolute lg:left-0 lg:top-[18%] lg:mt-0 lg:w-[250px]">
                            {heroFloatCards.map((card, index) => (
                                <FloatCard
                                    key={card.title}
                                    {...card}
                                    className={
                                        index === 1 ? "lg:ml-6" : index === 2 ? "lg:mr-8" : "lg:mr-3"
                                    }
                                />
                            ))}
                        </div>
                    </div>
                </div>

                {/* C3 — Floating real-data stats strip */}
                <div className="relative z-20 mx-auto mt-8 w-full max-w-[1200px] px-4 sm:px-6 lg:-mt-14 lg:px-8">
                    <StatsStrip
                        items={statItems}
                        loading={statsLoading}
                        error={statsError}
                        onRetry={reloadStats}
                    />
                </div>

                <svg
                    className="hero-wave absolute inset-x-0 bottom-0"
                    viewBox="0 0 1440 72"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    <path
                        d="M0 26C240 70 480 8 720 30s480 42 720-8v50H0Z"
                        fill="#EEF2FF"
                    />
                </svg>
            </section>

            {/* C4 — Our Events */}
            <section className="relative isolate overflow-hidden bg-grad-soft px-4 pb-20 pt-28 sm:px-6 lg:px-8">
                {venueImage && (
                    <img
                        src={venueImage}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="venue-image pointer-events-none absolute bottom-0 right-0 h-[420px] w-[62%] object-cover opacity-25"
                    />
                )}
                <div className="relative mx-auto max-w-7xl">
                    <SectionHeading
                        label="Our Events"
                        title="Explore Exciting Events"
                        gradientWord="Near You"
                        subtitle="From tech conferences to cultural festivals, find events that inspire you."
                        action={
                            <GradientButton as={Link} to="/expos">
                                View All Events
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </GradientButton>
                        }
                    />

                    <div className="mt-10">
                        {featuredLoading ? (
                            <Loading label="Loading events…" />
                        ) : featuredError ? (
                            <div className="card">
                                <ErrorState message={featuredError.message} onRetry={reloadFeatured} />
                            </div>
                        ) : featured.length > 0 ? (
                            <div
                                className="grid justify-center gap-6"
                                style={{
                                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 320px))"
                                }}
                            >
                                {featured.map((expo) => (
                                    <EventCard key={expo._id} expo={expo} />
                                ))}
                            </div>
                        ) : (
                            <div className="card p-10 text-center text-muted">
                                No events are published yet. Check back soon.
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* C5 — Why EventSphere */}
            <section id="features" className="scroll-mt-32 bg-white px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="mx-auto max-w-7xl">
                    <SectionHeading
                        label="Why EventSphere"
                        title="Everything you need to"
                        gradientWord="make it happen"
                        subtitle="One platform for planning, promoting and participating in events of every size."
                        align="center"
                        className="justify-center"
                    />
                    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                        {features.map((feature) => (
                            <FeatureCard key={feature.title} {...feature} />
                        ))}
                    </div>
                </div>
            </section>

            {/* C6 — Testimonials */}
            <section className="relative isolate overflow-hidden bg-lavender/45 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div
                    aria-hidden="true"
                    className="absolute -right-24 top-10 h-80 w-80 rounded-[50%] bg-white/40 blur-2xl"
                />
                <div className="relative mx-auto max-w-7xl">
                    <TestimonialSlider
                        header={
                            <SectionHeading
                                label="What Our Users Say"
                                title="Trusted by"
                                gradientWord="Professionals & Visitors"
                                subtitle="Feedback from the people who plan, exhibit at and attend events."
                            />
                        }
                        items={testimonials}
                    />
                </div>
            </section>

            {/* C7 — Gradient CTA band */}
            <CtaBand />
        </div>
    );
};

export default HomePage;
