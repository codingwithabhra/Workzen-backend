
const express = require("express");
const router = express.Router();

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/user.models");
const authMiddleware = require("../middleware/authMiddleware");


// ==========================================
// Function to create a new user
// ==========================================

async function createNewUser(newData) {
    try {
        const { username, email, password } = newData;

        // Validate required fields
        if (!username || !email || !password) {
            throw new Error("Username, email and password are required");
        }

        // Normalize input
        const normalizedUsername = username.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // Validate username
        if (normalizedUsername.length < 3 || normalizedUsername.length > 15) {
            throw new Error("Username must be between 3 and 15 characters");
        }

        // Validate password
        if (password.length < 8) {
            throw new Error("Password must be at least 8 characters");
        }

        // Check whether email already exists
        const existingEmail = await User.findOne({
            email: normalizedEmail,
        });

        if (existingEmail) {
            throw new Error("Email already registered");
        }

        // Check whether username already exists
        const existingUsername = await User.findOne({
            username: normalizedUsername,
        });

        if (existingUsername) {
            throw new Error("Username already taken");
        }

        // Hash password
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Create new user
        const newUser = new User({
            username: normalizedUsername,
            email: normalizedEmail,
            passwordHash,
        });

        const savedUser = await newUser.save();

        return savedUser;

    } catch (error) {
        throw error;
    }
}


// ==========================================
// USER SIGN UP API
// POST: /api/users/signup
// ==========================================

router.post("/signup", async (req, res) => {
    try {

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                error: "JWT secret is not configured",
            });
        }

        const newUser = await createNewUser(req.body);

        // Generate JWT
        const token = jwt.sign(
            {
                id: newUser._id,
                email: newUser.email,
                role: newUser.role,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // User details without password
        const user = {
            _id: newUser._id,
            username: newUser.username,
            email: newUser.email,
            role: newUser.role,
        };

        return res.status(201).json({
            message: "User registered successfully",
            token,
            user,
        });

    } catch (error) {
        console.error("Signup error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                error: "Username or email already exists",
            });
        }

        const validationErrors = [
            "Username, email and password are required",
            "Username must be between 3 and 15 characters",
            "Password must be at least 8 characters",
            "Email already registered",
            "Username already taken",
        ];

        if (validationErrors.includes(error.message)) {
            return res.status(400).json({
                error: error.message,
            });
        }

        return res.status(500).json({
            error: "Failed to register user",
        });
    }
});


// ==========================================
// USER LOG IN API
// POST: /api/users/login
// ==========================================

router.post("/login", async (req, res) => {
    try {

        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            return res.status(400).json({
                error: "Email and password are required",
            });
        }

        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({
                error: "Invalid input format",
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                error: "JWT secret is not configured",
            });
        }

        // Normalize email
        const normalizedEmail = email.trim().toLowerCase();

        // Find user and explicitly include passwordHash
        const user = await User.findOne({
            email: normalizedEmail,
        }).select("+passwordHash");

        // Check whether user exists
        if (!user) {
            return res.status(401).json({
                error: "Invalid email or password",
            });
        }

        // Check account status
        if (!user.isActive) {
            return res.status(403).json({
                error: "Your account has been deactivated",
            });
        }

        // Compare entered password with hashed password
        const isPasswordMatch = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPasswordMatch) {
            return res.status(401).json({
                error: "Invalid email or password",
            });
        }

        // Generate JWT
        const token = jwt.sign(
            {
                id: user._id,
                email: user.email,
                role: user.role,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // Return user details without passwordHash
        const userDetails = {
            _id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
        };

        return res.status(200).json({
            message: "Login successful",
            token,
            user: userDetails,
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            error: "Login failed",
        });
    }
});


// ==========================================
// USER DETAILS API (Protected)
// GET: /api/users/me
// ==========================================

router.get("/me", authMiddleware, async (req, res) => {
    try {

        // Find logged-in user using JWT ID
        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                error: "User not found",
            });
        }

        // Check account status
        if (!user.isActive) {
            return res.status(403).json({
                error: "Your account has been deactivated",
            });
        }

        // Return user details
        return res.status(200).json({
            message: "User details fetched successfully",
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
                createdAt: user.createdAt,
            },
        });

    } catch (error) {
        console.error("Get user details error:", error);

        return res.status(500).json({
            error: "Failed to fetch user details",
        });
    }
});


module.exports = router;
