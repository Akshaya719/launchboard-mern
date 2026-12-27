const express = require("express");
const Activity = require("../models/Activity");
const Workspace = require("../models/Workspace");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    if (!req.query.workspace) return res.status(400).json({ message: "workspace query parameter is required" });
    const member = await Workspace.exists({ _id: req.query.workspace, "members.user": req.user._id });
    if (!member) return res.status(403).json({ message: "You are not a member of this workspace" });
    const activity = await Activity.find({ workspace: req.query.workspace })
      .populate("actor", "name email")
      .populate("task", "title")
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ activity });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
