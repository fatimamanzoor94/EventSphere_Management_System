// Shared helpers for the Organizer expo dropdowns (Applications, Reservations,
// Floor plans, Sessions). The organizer's last expo selection is remembered in
// sessionStorage; a valid `expo` URL param always takes priority.

export const ORGANIZER_EXPO_STORAGE_KEY = "eventsphere:organizerExpo";

export const readStoredExpoId = () => {
    try {
        return window.sessionStorage.getItem(ORGANIZER_EXPO_STORAGE_KEY);
    } catch {
        return null;
    }
};

export const writeStoredExpoId = (id) => {
    try {
        if (id) window.sessionStorage.setItem(ORGANIZER_EXPO_STORAGE_KEY, id);
        else window.sessionStorage.removeItem(ORGANIZER_EXPO_STORAGE_KEY);
    } catch {
        /* storage unavailable (private mode etc.) - selection memory is best effort */
    }
};

export const isOwnExpoId = (expos, id) => {
    if (!id) return false;
    return expos.some((expo) => String(expo?._id) === String(id));
};

// Resolve the effective expo id: a valid URL param wins, then the stored
// selection, then "" (no expo selected).
export const resolveExpoId = (urlId, expos) => {
    if (urlId && isOwnExpoId(expos, urlId)) return String(urlId);
    const stored = readStoredExpoId();
    if (stored && isOwnExpoId(expos, stored)) return String(stored);
    return "";
};

// Dropdown option text with the record count, e.g. "Startup Summit (3)".
export const expoCountLabel = (expo, count) => `${expo.title} (${count ?? 0})`;

// Floor plan dropdown option text, marking expos that have no plan yet.
export const expoPlanLabel = (expo, hasPlan) =>
    hasPlan ? `${expo.title} (1)` : `${expo.title} (No plan)`;
