import Button from "./Button";

/*
 * Convenience wrapper for the primary gradient pill used across the
 * marketing pages. It keeps the gradient variant name in one place.
 */
const GradientButton = ({ children, ...props }) => (
    <Button variant="primary" {...props}>
        {children}
    </Button>
);

export default GradientButton;
