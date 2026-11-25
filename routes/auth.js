const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const protect = require("../middleware/auth");

const router = express.Router();

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

// What we send back to the frontend (never the password)
const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  bio: u.bio,
  loginCount: u.loginCount,
  lastLogin: u.lastLogin,
  createdAt: u.createdAt,
  loginHistory: (u.loginHistory || []).slice(-5).reverse(),
});

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: "Name, email and password are required" });
    if (password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: "An account with this email already exists" });

    const user = await User.create({
      name,
      email,
      password,
      loginCount: 1,
      lastLogin: new Date(),
      loginHistory: [{ ip: req.ip, userAgent: req.headers["user-agent"] }],
    });

    res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ message: "Incorrect email or password" });

    user.loginCount += 1;
    user.lastLogin = new Date();
    user.loginHistory.push({ ip: req.ip, userAgent: req.headers["user-agent"] });
    await user.save();

    res.json({ token: signToken(user._id), user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/auth/me  (protected)
router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));

// PUT /api/auth/profile  (protected)
router.put("/profile", protect, async (req, res) => {
  try {
    const { name, bio } = req.body;
    if (name !== undefined) req.user.name = name;
    if (bio !== undefined) req.user.bio = bio;
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
