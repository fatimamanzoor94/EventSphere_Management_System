import { Component } from "react";
import Button from "./Button";

class RouteErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error) {
        // Keep console detail for debugging without crashing the whole app.
        console.error("Route failed to load:", error);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-6 text-center">
                    <p className="text-sm font-medium text-slate-700">Something went wrong while loading this page.</p>
                    <Button variant="secondary" onClick={() => window.location.reload()}>Reload</Button>
                </div>
            );
        }
        return this.props.children;
    }
}

export default RouteErrorBoundary;
