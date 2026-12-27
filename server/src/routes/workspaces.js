const express = require("express");
const Workspace = require("../models/Workspace");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const workspaces = await Workspace.find({ "members.user": req.user._id })
      .populate("members.user", "name email")
      .populate("owner", "name email");
    res.json({ workspaces });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    if (typeof req.body.name !== "string" || !req.body.name.trim()) {
      return res.status(400).json({ message: "Workspace name is required" });
    }
    const workspace = await Workspace.create({
      name: req.body.name.trim(),
      owner: req.user._id,
      members: [{ user: req.user._id, role: "owner" }],
    });
    res.status(201).json(workspace);
  } catch (error) {
    next(error);
  }
});

router.post("/:id/members", async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.id);
    if (!workspace) return res.status(404).json({ message: "Workspace not found" });
    const membership = workspace.members.find((item) => item.user.equals(req.user._id));
    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return res.status(403).json({ message: "Only workspace owners and admins can add members" });
    }
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });
    if (workspace.members.some((item) => item.user.equals(user._id))) {
      return res.status(409).json({ message: "User is already a workspace member" });
    }
    workspace.members.push({ user: user._id, role: req.body.role === "admin" ? "admin" : "member" });
    await workspace.save();
    await workspace.populate("members.user", "name email");
    res.status(201).json(workspace);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
