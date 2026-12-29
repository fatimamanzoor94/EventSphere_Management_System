const mongoose = require("mongoose");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

dotenv.config();

const TEST_ACCOUNTS = [
    {
        email: "admin.test@eventsphere.local",
        fullName: "Test Admin",
        role: "Admin"
    },
    {
        email: "organizer.test@eventsphere.local",
        fullName: "Test Organizer",
        role: "Organizer"
    },
    {
        email: "exhibitor.test@eventsphere.local",
        fullName: "Test Exhibitor",
        role: "Exhibitor"
    },
    {
        email: "attendee.test@eventsphere.local",
        fullName: "Test Attendee",
        role: "Attendee"
    }
];

const DEFAULT_TEST_PASSWORD = "EventSphere!Test2026";

const isCompliantPassword = (value) =>
    typeof value === "string" &&
    value.length >= 8 &&
    value.length <= 64 &&
    Buffer.byteLength(value, "utf8") <= 72 &&
    !/\s/.test(value) &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value) &&
    /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(value);

const seedTestAccounts = async () => {
    try {
        if (process.env.NODE_ENV === "production") {
            throw new Error("Refusing to seed test accounts in production.");
        }

        const password = process.env.TEST_ACCOUNT_PASSWORD || DEFAULT_TEST_PASSWORD;

        if (!isCompliantPassword(password)) {
            throw new Error(
                "TEST_ACCOUNT_PASSWORD must be 8-64 characters, at most 72 bytes, and include uppercase, lowercase, digit and special characters without whitespace."
            );
        }

        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing.");
        }

        await mongoose.connect(process.env.MONGO_URI);

        for (const account of TEST_ACCOUNTS) {
            const existingUser = await User.findOne({ email: account.email }).select("email");

            if (existingUser) {
                console.log(`Skipped: ${account.email}`);
                continue;
            }

            const hashedPassword = await bcrypt.hash(password, 12);

            await User.create({
                ...account,
                password: hashedPassword,
                isActive: true,
                isEmailVerified: true
            });

            console.log(`Created: ${account.email}`);
        }
    } catch (error) {
        console.error("Test account seed error:", error.message);
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    }
};

seedTestAccounts();
