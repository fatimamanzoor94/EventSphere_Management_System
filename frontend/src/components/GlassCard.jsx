/* Frosted white surface for cards placed over the light hero photo. */
const GlassCard = ({ as: Component = "div", className = "", children, ...props }) => (
    <Component className={`glass-card rounded-2xl ${className}`} {...props}>
        {children}
    </Component>
);

export default GlassCard;
