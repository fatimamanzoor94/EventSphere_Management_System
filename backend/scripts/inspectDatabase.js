/**
 * Read-only database inspector for EventSphere.
 * Prints collection counts and the union of field names actually stored in
 * existing documents. Never writes, updates or deletes anything.
 *
 * Usage: npm run inspect:db
 */
require("dotenv").config();
const mongoose = require("mongoose");

const COLLECTIONS = [
    "users",
    "expos",
    "exhibitorprofiles",
    "expoapplications",
    "halls",
    "booths",
    "boothreservations",
    "floorplans",
    "speakers",
    "sessions",
    "sessionregistrations",
    "sessionbookmarks",
    "exporegistrations"
];

(async () => {
    if (!process.env.MONGO_URI) {
        console.error("MONGO_URI is missing. Nothing was read.");
        process.exitCode = 1;
        return;
    }

    let connection;
    try {
        connection = await mongoose.connect(process.env.MONGO_URI);
        console.log(`Database: ${connection.connection.name}`);

        const db = connection.connection.db;
        const existing = new Set(
            (await db.listCollections().toArray()).map((c) => c.name)
        );

        for (const name of COLLECTIONS) {
            if (!existing.has(name)) {
                console.log(`${name}: COLLECTION DOES NOT EXIST`);
                continue;
            }

            const collection = db.collection(name);
            const count = await collection.countDocuments({});
            const fields = await collection
                .aggregate([
                    { $project: { fieldNames: { $objectToArray: "$$ROOT" } } },
                    { $unwind: "$fieldNames" },
                    { $group: { _id: "$fieldNames.k" } },
                    { $sort: { _id: 1 } }
                ])
                .toArray();

            console.log(
                `${name}: ${count} document(s); fields: ${fields
                    .map((f) => f._id)
                    .join(", ")}`
            );
        }

        if (existing.has("users")) {
            const roles = await db
                .collection("users")
                .aggregate([
                    { $group: { _id: "$role", count: { $sum: 1 } } },
                    { $sort: { _id: 1 } }
                ])
                .toArray();
            console.log(
                `Users by role: ${roles
                    .map((r) => `${r._id}=${r.count}`)
                    .join(", ")}`
            );
        }

        if (existing.has("floorplans")) {
            const plan = await db.collection("floorplans").findOne({});
            if (plan) {
                console.log(
                    `FloorPlan zones: ${Array.isArray(plan.zones) ? plan.zones.length : 0}; ` +
                        `canvasSettings keys: ${
                            plan.canvasSettings
                                ? Object.keys(plan.canvasSettings).join(", ")
                                : "none"
                        }`
                );
            }
        }
    } catch (error) {
        console.error(`Database inspection failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        if (connection) {
            await mongoose.disconnect();
        }
    }
})();
