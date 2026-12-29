import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { http } from "../api/client";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchMe = useCallback(async () => {
        try {
            const response = await http.get("/auth/me");
            setUser(response.user || null);
            return response.user || null;
        } catch (error) {
            // Only an explicit 401 invalidates the session. Network failures
            // and rate-limit responses must not silently log the user out.
            if (error?.status === 401) {
                setUser(null);
            }
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMe();
    }, [fetchMe]);

    useEffect(() => {
        const handleUnauthorized = () => {
            setUser(null);
        };

        window.addEventListener("EventSphere:unauthorized", handleUnauthorized);
        return () =>
            window.removeEventListener("EventSphere:unauthorized", handleUnauthorized);
    }, []);

    const login = useCallback(async (email, password) => {
        const response = await http.post("/auth/login", { email, password });
        // Cookie is set by the server. Refresh from /me as the source of truth.
        const me = await fetchMe();
        return me || response.user;
    }, [fetchMe]);

    const register = useCallback(async (payload) => {
        return http.post("/auth/register", payload);
    }, []);

    const logout = useCallback(async () => {
        try {
            await http.post("/auth/logout");
        } catch {
            // Always clear local state even if the network call fails.
        } finally {
            setUser(null);
        }
    }, []);

    const refreshUser = useCallback(async () => {
        await fetchMe();
    }, [fetchMe]);

    const value = useMemo(
        () => ({
            user,
            token: null,
            loading,
            isAuthenticated: Boolean(user),
            role: user?.role || null,
            login,
            register,
            logout,
            refreshUser
        }),
        [user, loading, login, register, logout, refreshUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside an AuthProvider.");
    }

    return context;
};
