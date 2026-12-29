import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";

import PublicLayout from "./components/PublicLayout";
import DashboardLayout from "./components/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import Loading from "./components/Loading";
import RouteErrorBoundary from "./components/RouteErrorBoundary";

const HomePage = lazy(() => import("./pages/public/HomePage"));
const ExposPage = lazy(() => import("./pages/public/ExposPage"));
const ExpoDetailPage = lazy(() => import("./pages/public/ExpoDetailPage"));
const ExhibitorsPage = lazy(() => import("./pages/public/ExhibitorsPage"));
const ExhibitorDetailPage = lazy(() => import("./pages/public/ExhibitorDetailPage"));
const AboutPage = lazy(() => import("./pages/public/AboutPage"));
const ContactPage = lazy(() => import("./pages/public/ContactPage"));
const NotFoundPage = lazy(() => import("./pages/public/NotFoundPage"));

const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("./pages/auth/VerifyEmailPage"));
const ProfilePage = lazy(() => import("./pages/auth/ProfilePage"));

const DashboardPage = lazy(() => import("./pages/dashboards/DashboardPage"));
const NotificationsPage = lazy(() => import("./pages/dashboards/NotificationsPage"));
const MessagesPage = lazy(() => import("./pages/dashboards/MessagesPage"));
const SupportPage = lazy(() => import("./pages/dashboards/SupportPage"));

const PageFallback = () => <Loading label="Loading page..." className="py-10" />;

const App = () => (
    <RouteErrorBoundary>
        <Suspense fallback={<PageFallback />}>
            <Routes>
                <Route element={<PublicLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="expos" element={<ExposPage />} />
                    <Route path="expos/:id" element={<ExpoDetailPage />} />
                    <Route path="exhibitors" element={<ExhibitorsPage />} />
                    <Route path="exhibitors/:id" element={<ExhibitorDetailPage />} />
                    <Route path="about" element={<AboutPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                </Route>

                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
                <Route path="/verify-email/:token" element={<VerifyEmailPage />} />

                <Route element={<ProtectedRoute />}>
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route element={<DashboardLayout />}>
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/dashboard/notifications" element={<NotificationsPage />} />
                        <Route path="/dashboard/messages" element={<MessagesPage />} />
                        <Route path="/dashboard/support" element={<SupportPage />} />
                    </Route>
                </Route>
            </Routes>
        </Suspense>
    </RouteErrorBoundary>
);

export default App;
