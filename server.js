require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;


// MIDDLEWARE
app.use(express.json());

app.use(express.urlencoded({
    extended: true
}));


// SESSION CONFIGURATION
app.use(session({
    secret: process.env.SESSION_SECRET || "change-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 7 * 24 * 60 * 60 * 1000
    }
}));


// SERVE STATIC FILES
app.use(express.static(
    path.join(__dirname, "public")
));


// HEALTH CHECK ROUTE
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "SocialHub server is running"
    });
});


// API ROUTES
app.use("/api/auth", require("./routes/authRoutes"));

app.use("/api/posts", require("./routes/postRoutes"));

app.use("/api/users", require("./routes/userRoutes"));


// CONNECT TO MONGODB AND START SERVER
(async () => {
    try {
        if (!process.env.MONGODB_URI) {
            throw Error("MONGODB_URI missing in .env");
        }

        console.log("Connecting to MongoDB...");

        await mongoose.connect(process.env.MONGODB_URI);

        console.log("MongoDB Connected Successfully!");

        app.listen(PORT, () => {
            console.log(`SocialHub running at http://localhost:${PORT}`);
        });

    } catch (e) {
        console.error("Server startup error:", e.message);
        process.exit(1);
    }
})();