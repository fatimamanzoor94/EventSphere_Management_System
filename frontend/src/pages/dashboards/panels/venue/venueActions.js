import { createVenueFormActions } from "./venueFormActions";
import { createVenueMiscActions } from "./venueMiscActions";

export function createVenueActions(ctx) {
    return { ...createVenueFormActions(ctx), ...createVenueMiscActions(ctx) };
}
