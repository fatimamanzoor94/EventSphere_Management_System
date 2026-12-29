/**
 * Launch a second backend instance for integration tests.
 *
 * - Uses a separate MongoDB database (`eventsphere_test`) derived from the
 *   configured MONGO_URI. The production database is never touched.
 * - Uses port 5001 by default so the development server can keep running.
 * - Never prints connection strings or credentials.
 *
 * Usage: npm run server:test
 */
require("dotenv").config();

const rawUri = process.env.MONGO_URI || "";

if (!rawUri) {
    console.error("MONGO_URI is missing. Test server was not started.");
    process.exit(1);
}

// Replace the database name in the connection string, preserving any query
// string and credentials. Works for both mongodb:// and mongodb+srv:// URIs.
const testUri = rawUri.replace(
    /(\/\/[^/]+\/)([^?]*)/,
    "$1eventsphere_test"
);

if (testUri === rawUri || !/_test/.test(testUri)) {
    console.error("Could not derive a test database URI. Test server not started.");
    process.exit(1);
}

process.env.MONGO_URI = testUri;
process.env.PORT = process.env.TEST_PORT || "5001";
process.env.NODE_ENV = "test";

console.log(`Test server starting on port ${process.env.PORT} (isolated database).`);

require("../server");
