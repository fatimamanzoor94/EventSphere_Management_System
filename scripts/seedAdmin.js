
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

// Load environment variables
dotenv.config();

// =====================================
// SEED ADMIN ACCOUNT
// =====================================

const seedAdmin = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Connected Successfully!");

        // Get Admin credentials from .env
        const fullName = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
        const password = process.env.ADMIN_PASSWORD;

        // Validate credentials
        if (!fullName || !email || !password) {
            throw new Error("Admin credentials are missing in .env file.");
        }

        if (password.length < 8) {
            throw new Error("Admin password must be at least 8 characters.");
        }

        // Check if Admin already exists
        const existingAdmin = await User.findOne({
            role: "Admin"
        });

        if (existingAdmin) {
            console.log("Admin account already exists!");
            console.log("Email:", existingAdmin.email);
            return;
        }

        // Check if email is already registered
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error(
                "This email is already registered with another role."
            );
        }

        // Hash Admin password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create Admin account
        const admin = await User.create({
            fullName,
            email,
            password: hashedPassword,
            role: "Admin",
            isActive: true,
            isEmailVerified: true
        });

        console.log("------------------------------------");
        console.log("Admin Account Created Successfully!");
        console.log("Admin ID:", admin._id);
        console.log("Admin Name:", admin.fullName);
        console.log("Admin Email:", admin.email);
        console.log("Admin Role:", admin.role);
        console.log("------------------------------------");

    } catch (error) {
        console.error("Admin Seed Error:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
        console.log("MongoDB Connection Closed.");
    }
};

// Run seed function
seedAdmin();
