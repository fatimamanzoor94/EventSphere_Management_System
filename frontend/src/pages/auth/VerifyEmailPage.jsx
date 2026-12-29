import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import AuthShell from "../../components/AuthShell";
import { http } from "../../api/client";
import Button from "../../components/Button";

const VerifyEmailPage = () => {
    const { token } = useParams();
    const [state, setState] = useState("loading");
    const [message, setMessage] = useState("Verifying your email address…");
    const verifiedTokenRef = useRef(null);

    useEffect(() => {
        if (verifiedTokenRef.current === token) return;

        verifiedTokenRef.current = token;

        const verify = async () => {
            try {
                const response = await http.get(`/auth/verify-email/${token}`);
                setState("success");
                setMessage(response.message);
            } catch (err) {
                setState("error");
                setMessage(err.message || "This verification link is invalid or expired.");
            }
        };

        verify();
    }, [token]);

    const Icon = state === "success" ? CheckCircle2 : state === "error" ? XCircle : Loader2;
    const color = state === "success" ? "text-royal" : state === "error" ? "text-danger" : "text-steel-600";

    return (
        <AuthShell
            title="Email verification"
            subtitle="Confirming your account email address."
            footer={<Link to="/login" className="auth-link font-bold text-steel-600">Go to login →</Link>}
        >
            <div className="card p-8 text-center">
                <Icon className={`mx-auto h-12 w-12 ${color} ${state === "loading" ? "animate-spin" : ""}`} />
                <p className="mt-5 text-sm leading-relaxed text-slate-600">{message}</p>
                <Button as={Link} variant="primary" fullWidth className="mt-7" to="/login">Continue to login</Button>
            </div>
        </AuthShell>
    );
};

export default VerifyEmailPage;