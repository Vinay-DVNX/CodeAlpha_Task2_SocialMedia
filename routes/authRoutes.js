const router = require("express").Router();
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const auth = require("../middleware/auth");

// REGISTER ROUTE
router.post("/register", async (req, res) => {
    try {
        let { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters."
            });
        }

        if (
            await User.findOne({
                $or: [
                    { email: email.toLowerCase() },
                    { username }
                ]
            })
        ) {
            return res.status(409).json({
                message: "Username or email already exists."
            });
        }

        let user = await User.create({
            username,
            email,
            passwordHash: await bcrypt.hash(password, 12)
        });

        req.session.userId = user.id;

        res.status(201).json({
            success: true,
            user: {
                _id: user.id,
                username: user.username,
                email: user.email,
                bio: user.bio,
                followers: [],
                following: []
            }
        });

    } catch (e) {
        res.status(500).json({
            message: "Could not create account."
        });
    }
});


// LOGIN ROUTE
router.post("/login", async (req, res) => {
    try {
        let user = await User.findOne({
            email: String(req.body.email || "").toLowerCase()
        });

        if (
            !user ||
            !await bcrypt.compare(
                req.body.password || "",
                user.passwordHash
            )
        ) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        req.session.userId = user.id;

        res.json({
            success: true,
            user: {
                _id: user.id,
                username: user.username,
                email: user.email,
                bio: user.bio,
                followers: user.followers,
                following: user.following
            }
        });

    } catch (e) {
        res.status(500).json({
            message: "Could not log in."
        });
    }
});


// LOGOUT ROUTE
router.post("/logout", (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true });
    });
});


// GET LOGGED-IN USER
router.get("/me", auth, async (req, res) => {
    let user = await User.findById(req.session.userId)
        .select("username email bio followers following");

    if (!user) {
        return res.status(404).json({
            message: "User not found."
        });
    }

    res.json({
        success: true,
        user
    });
});


// EXPORT ROUTER
module.exports = router;