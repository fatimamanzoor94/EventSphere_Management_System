import { useEffect, useRef } from "react";
import { useSocket } from "../context/SocketContext";

/**
 * Subscribe a page or panel to live changes for one expo.
 * Handlers are optional and are called without any toast so refreshes stay silent.
 */
export const useExpoLiveUpdates = (expoId, handlers = {}) => {
    const { socket, connected, joinExpo, leaveExpo } = useSocket();
    const handlersRef = useRef(handlers);
    handlersRef.current = handlers;

    useEffect(() => {
        if (!expoId || !socket || !connected) {
            return undefined;
        }

        const call = (name, payload) => {
            try {
                handlersRef.current?.[name]?.(payload);
            } catch {
                // Live refresh is best-effort; never interrupt the page.
            }
        };

        const onSessionChanged = (payload) => call("onSessionChanged", payload);
        const onBoothChanged = (payload) => call("onBoothChanged", payload);
        const onFloorPlanChanged = (payload) => call("onFloorPlanChanged", payload);

        joinExpo(expoId);
        socket.on("session:changed", onSessionChanged);
        socket.on("booth:changed", onBoothChanged);
        socket.on("floorplan:changed", onFloorPlanChanged);

        return () => {
            socket.off("session:changed", onSessionChanged);
            socket.off("booth:changed", onBoothChanged);
            socket.off("floorplan:changed", onFloorPlanChanged);
            leaveExpo(expoId);
        };
    }, [expoId, socket, connected, joinExpo, leaveExpo]);
};
