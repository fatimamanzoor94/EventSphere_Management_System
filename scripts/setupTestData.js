/**
 * Prepare the isolated integration-test database.
 *
 * Creates ONE test-only administrator if it does not already exist. It never
 * touches the production database and never overwrites an existing password.
 *
 * Usage: npm run test:setup
 */
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

const TEST_DB = "eventsphere_test";
const TEST_ADMIN_EMAIL = "admin.test@eventsphere.local";

const testUri = (process.env.MONGO_URI || "").replace(
    /(\/\/[^/]+\/)([^?]*)/,
    `$1${TEST_DB}`
);

(async () => {
    if (!testUri || testUri === process.env.MONGO_URI) {
        console.error("Could not derive the test database URI. Nothing was changed.");
        process.exitCode = 1;
        return;
    }

    try {
        await mongoose.connect(testUri);

        const existing = await User.findOne({ email: TEST_ADMIN_EMAIL });

        if (!existing) {
            await User.create({
                fullName: "Integration Test Admin",
                email: TEST_ADMIN_EMAIL,
                password: await bcrypt.hash("TestAdmin@123", 12),
                role: "Admin",
                isActive: true,
                isEmailVerified: true
            });
            console.log("Test admin created in the isolated test database.");
        } else {
            console.log("Test admin already exists; password was not changed.");
        }

        console.log("Test database is ready. Production data was not modified.");
    } catch (error) {
        console.error(`Test setup failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
})();
