import ImageCaptionCard from "./ImageCaptionCard";

/*
 * Backwards-compatible wrapper. The shared implementation lives in
 * ImageCaptionCard so the landing page and public expo list stay in sync.
 */
const ExpoCard = ({ expo }) => <ImageCaptionCard expo={expo} />;

export default ExpoCard;
