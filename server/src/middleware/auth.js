const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function requireAuth(req, res, next) {
  const token = req.cookies?.taskflow_token || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ message: "Authentication required" });
  if (!process.env.JWT_SECRET) return next(new Error("JWT_SECRET is not configured"));

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    res.status(401).json({ message: "Invalid or expired session" });
    return;
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: "User no longer exists" });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = requireAuth;
