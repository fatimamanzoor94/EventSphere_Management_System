import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import Button from "../../components/Button";

const NotFoundPage = () => (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-steel-100 text-steel-600">
            <Compass className="h-10 w-10" />
        </span>
        <p className="mt-6 text-sm font-bold uppercase tracking-widest text-steel-600">404</p>
        <h1 className="section-title mt-2">This page wandered off</h1>
        <p className="mt-3 max-w-md text-slate-600">
            The page you are looking for does not exist or has been moved.
        </p>
        <Button as={Link} variant="primary" className="mt-7" to="/">Back to home</Button>
    </div>
);

export default NotFoundPage;
