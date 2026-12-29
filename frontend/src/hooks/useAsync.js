import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "../context/ToastContext";

/**
 * Fetch data with loading/error state. `run` can be called again to refresh.
 * The request function receives an AbortSignal-compatible config placeholder
 * only when needed; cancellation is handled by ignoring stale responses.
 */
export const useAsync = (request, deps = [], { immediate = true } = {}) => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(immediate);
    const [error, setError] = useState(null);
    const requestRef = useRef(request);
    const counterRef = useRef(0);
    requestRef.current = request;

    const run = useCallback(async () => {
        const id = ++counterRef.current;
        setLoading(true);
        setError(null);

        try {
            const result = await requestRef.current();
            if (id === counterRef.current) {
                setData(result);
            }
            return result;
        } catch (err) {
            if (id === counterRef.current) {
                setError(err);
            }
            throw err;
        } finally {
            if (id === counterRef.current) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        if (immediate) {
            run().catch(() => {
                // Error state is already stored for the UI to render.
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    return { data, loading, error, run, setData };
};

/** Mutation helper that shows a toast on success/failure. */
export const useMutation = (action, successMessage) => {
    const toast = useToast();
    const [pending, setPending] = useState(false);

    const execute = useCallback(
        async (...args) => {
            setPending(true);
            try {
                const result = await action(...args);
                if (successMessage) {
                    toast.success(
                        typeof successMessage === "function"
                            ? successMessage(result)
                            : successMessage
                    );
                }
                return result;
            } catch (err) {
                toast.error(err?.message || "The action could not be completed.");
                throw err;
            } finally {
                setPending(false);
            }
        },
        [action, successMessage, toast]
    );

    return { execute, pending };
};
