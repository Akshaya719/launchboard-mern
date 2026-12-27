const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Workspace = require("../models/Workspace");
const requireAuth = require("../middleware/auth");

const router = express.Router();

function signToken(user) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function setSession(res, user) {
  const token = signToken(user);
  res.cookie("taskflow_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
}

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (
      typeof name !== "string" || !name.trim()
      || typeof email !== "string" || !email.trim()
      || typeof password !== "string" || password.length < 8
      || Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({ message: "Name, a valid email, and a password between 8 and 72 bytes are required" });
    }
    if (await User.findOne({ email: email.toLowerCase().trim() })) {
      return res.status(409).json({ message: "An account already exists for this email" });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email: email.toLowerCase().trim(), passwordHash });
    const workspace = await Workspace.create({
      name: `${user.name}'s Workspace`,
      owner: user._id,
      members: [{ user: user._id, role: "owner" }],
    });
    setSession(res, user);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email }, workspace });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await user.comparePassword(req.body.password || ""))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    setSession(res, user);
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("taskflow_token");
  res.status(204).send();
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: { id: req.user.id, name: req.user.name, email: req.user.email } });
});

module.exports = router;
