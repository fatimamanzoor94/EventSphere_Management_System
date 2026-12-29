/**
 * One-time repair for inconsistent attendee registrations.
 *
 * Cancels active SessionRegistration records whose attendee does not have an
 * active (Registered or Attended) ExpoRegistration for the same expo. Session
 * seats are derived from active registration counts, so cancelling the records
 * restores the seats automatically. Nothing is deleted.
 *
 * Usage (from backend/):
 *   npm run fix:orphan-session-registrations
 *   npm run fix:orphan-session-registrations -- --dry-run
 *
 * The script is idempotent: running it again only reports/fixes records that
 * are still active and still missing a parent expo registration.
 */
require("dotenv").config();

const mongoose = require("mongoose");

const SessionRegistration = require("../models/SessionRegistration");
const ExpoRegistration = require("../models/ExpoRegistration");
const {
    cancelSessionRegistrationRecord
} = require("../controllers/sessionRegistrationController");

const DRY_RUN = process.argv.includes("--dry-run");
const BATCH_SIZE = 100;

(async () => {
    if (!process.env.MONGO_URI) {
        console.error("MONGO_URI is missing. Nothing was changed.");
        process.exitCode = 1;
        return;
    }

    let connection;

    try {
        connection = await mongoose.connect(process.env.MONGO_URI);
        console.log(`Database: ${connection.connection.name}`);
        console.log(
            DRY_RUN
                ? "Mode: dry run (no records will be changed)"
                : "Mode: apply (orphaned active registrations will be cancelled)"
        );

        const orphaned = await SessionRegistration.aggregate([
            { $match: { status: "Registered" } },
            {
                $lookup: {
                    from: ExpoRegistration.collection.name,
                    let: { expoId: "$expo", attendeeId: "$attendee" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$expo", "$$expoId"] },
                                        { $eq: ["$attendee", "$$attendeeId"] },
                                        {
                                            $or: [
                                                { $eq: ["$status", "Registered"] },
                                                { $eq: ["$status", "Attended"] }
                                            ]
                                        }
                                    ]
                                }
                            }
                        },
                        { $project: { _id: 1 } }
                    ],
                    as: "activeExpoRegistrations"
                }
            },
            {
                $match: {
                    "activeExpoRegistrations.0": { $exists: false }
                }
            },
            {
                $project: {
                    _id: 1,
                    session: 1,
                    expo: 1,
                    attendee: 1,
                    registeredAt: 1
                }
            }
        ]).allowDiskUse(true);

        console.log(`Active session registrations without a parent expo registration: ${orphaned.length}`);

        if (!orphaned.length) {
            console.log("Nothing to fix.");
            return;
        }

        for (const item of orphaned.slice(0, 10)) {
            console.log(
                `  registration ${item._id} | session ${item.session} | expo ${item.expo} | attendee ${item.attendee}`
            );
        }

        if (orphaned.length > 10) {
            console.log(`  ...and ${orphaned.length - 10} more`);
        }

        if (DRY_RUN) {
            console.log("Dry run complete. Re-run without --dry-run to apply the fix.");
            return;
        }

        let cancelled = 0;
        const affectedSessions = new Set();

        for (let index = 0; index < orphaned.length; index += BATCH_SIZE) {
            const ids = orphaned
                .slice(index, index + BATCH_SIZE)
                .map((item) => item._id);

            const registrations = await SessionRegistration.find({
                _id: { $in: ids },
                status: "Registered"
            });

            for (const registration of registrations) {
                const outcome = await cancelSessionRegistrationRecord(
                    registration,
                    { allowStarted: true }
                );

                if (outcome.error) {
                    throw new Error(outcome.error.message);
                }

                cancelled += 1;
                affectedSessions.add(String(registration.session));
            }
        }

        console.log(
            `Cancelled ${cancelled} orphaned session registration(s); seats restored for ${affectedSessions.size} session(s).`
        );
    } catch (error) {
        console.error(`Repair failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        if (connection) {
            await mongoose.disconnect();
        }
    }
})();
