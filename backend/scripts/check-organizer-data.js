/**
 * Read-only diagnostic for the Organizer panel issues:
 *  - expos with invalid category/status enum values
 *  - sessions scheduled outside their expo's dates
 *  - booth / revenue comparison between Organizer venue KPIs and Admin analytics
 *
 * Never modifies any document.
 *
 * Usage: node scripts/check-organizer-data.js
 */
require("dotenv").config();
const mongoose = require("mongoose");

const Expo = require("../models/Expo");
const Booth = require("../models/Booth");
const BoothReservation = require("../models/BoothReservation");
const Session = require("../models/Session");

const startOfUtcDay = (date) =>
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const endOfUtcDay = (date) =>
    new Date(
        Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth(),
            date.getUTCDate(),
            23,
            59,
            59,
            999
        )
    );

const bookedStatuses = new Set(["Booked", "Reserved", "Assigned", "Occupied"]);

(async () => {
    if (!process.env.MONGO_URI) {
        console.error("MONGO_URI is missing. Nothing was read.");
        process.exitCode = 1;
        return;
    }

    let connection;
    try {
        connection = await mongoose.connect(process.env.MONGO_URI);
        console.log(`Database: ${connection.connection.name}\n`);

        const categories = Expo.schema.path("category").enumValues;
        const statuses = Expo.schema.path("status").enumValues;

        const [expos, sessions, booths, reservations] = await Promise.all([
            Expo.find({}).select("title category status startDate endDate organizer").lean(),
            Session.find({}).select("title startTime endTime expo status").lean(),
            Booth.find({}).select("boothNumber price status expo").lean(),
            BoothReservation.find({ status: "Approved" })
                .select("booth expo price")
                .lean()
        ]);

        const expoMap = new Map(expos.map((expo) => [String(expo._id), expo]));
        const boothMap = new Map(booths.map((booth) => [String(booth._id), booth]));

        console.log("=== Expos with invalid category/status ===");
        const invalidExpos = expos.filter(
            (expo) =>
                (expo.category != null && !categories.includes(expo.category)) ||
                (expo.status != null && !statuses.includes(expo.status))
        );
        if (!invalidExpos.length) console.log("(none)");
        invalidExpos.forEach((expo) =>
            console.log(
                `- ${expo.title} (${expo._id}): category="${expo.category}", status="${expo.status}"`
            )
        );

        console.log("\n=== Sessions outside expo dates ===");
        const invalidSessions = sessions.filter((session) => {
            const expo = expoMap.get(String(session.expo));
            if (!expo?.startDate || !expo?.endDate) return false;
            return (
                new Date(session.startTime) < startOfUtcDay(new Date(expo.startDate)) ||
                new Date(session.endTime) > endOfUtcDay(new Date(expo.endDate))
            );
        });
        if (!invalidSessions.length) console.log("(none)");
        invalidSessions.forEach((session) => {
            const expo = expoMap.get(String(session.expo));
            console.log(
                `- ${session.title} (${session._id}): ${new Date(session.startTime).toISOString()} to ${new Date(session.endTime).toISOString()} | expo "${expo.title}" (${expo._id}): ${new Date(expo.startDate).toISOString().slice(0, 10)} to ${new Date(expo.endDate).toISOString().slice(0, 10)}`
            );
        });

        console.log("\n=== Booths and approved booth revenue by expo ===");
        for (const expo of expos) {
            const expoBooths = booths.filter(
                (booth) => String(booth.expo) === String(expo._id)
            );
            const booked = expoBooths.filter((booth) => bookedStatuses.has(booth.status));
            const approved = reservations.filter(
                (reservation) => String(reservation.expo) === String(expo._id)
            );
            const approvedWithBooth = approved.filter((r) => boothMap.has(String(r.booth)));
            const bookedRevenue = booked.reduce((sum, b) => sum + (Number(b.price) || 0), 0);
            const approvedRevenue = approvedWithBooth.reduce(
                (sum, r) => sum + (Number(boothMap.get(String(r.booth)).price) || 0),
                0
            );
            console.log(
                `- ${expo.title} (${expo._id}) organizer=${expo.organizer}: booths=${expoBooths.length}, booked=${booked.length} (Rs ${bookedRevenue}), approved reservations=${approved.length} (Rs ${approvedRevenue})`
            );
        }
        console.log(
            `\nTotals: booths=${booths.length}, approved reservations=${reservations.length}`
        );
    } catch (error) {
        console.error("Read-only check failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
})();
