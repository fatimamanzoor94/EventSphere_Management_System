
// ============================================
// 1. IMPORT MONGOOSE
// ============================================

const mongoose = require("mongoose");


// ============================================
// 2. CONNECT TO MONGODB
// ============================================

const connectDB = async () => {
    try {

        // Check whether MongoDB URI exists
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing in .env file");
        }

        // Connect to MongoDB Atlas
        const connection = await mongoose.connect(
            process.env.MONGO_URI
        );

        // Connection successful
        console.log("------------------------------------");
        console.log("MongoDB Connected Successfully!");
        console.log(`Database Host: ${connection.connection.host}`);
        console.log(`Database Name: ${connection.connection.name}`);
        console.log("------------------------------------");

        return connection;

    } catch (error) {

        console.error("MongoDB Connection Failed:", error.message);

        // Pass error to server.js
        throw error;
    }
};


// ============================================
// 3. EXPORT FUNCTION
// ============================================

module.exports = connectDB;
