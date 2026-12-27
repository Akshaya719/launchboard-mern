const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Task = require("../models/Task");
const Activity = require("../models/Activity");
const Workspace = require("../models/Workspace");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

const uploadDir = path.join(__dirname, "../../uploads");
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "application/pdf", "text/plain"];
    if (!allowed.includes(file.mimetype)) {
      const error = new Error("Unsupported attachment type");
      error.status = 400;
      return cb(error);
    }
    cb(null, true);
  },
});

async function memberWorkspace(workspaceId, userId) {
  return Workspace.findOne({ _id: workspaceId, "members.user": userId });
}

function assigneeIsMember(workspace, assigneeId) {
  return !assigneeId || workspace.members.some((item) => item.user.equals(assigneeId));
}

router.get("/", async (req, res, next) => {
  try {
    if (!req.query.workspace) return res.status(400).json({ message: "workspace query parameter is required" });
    if (!(await memberWorkspace(req.query.workspace, req.user._id))) {
      return res.status(403).json({ message: "You are not a member of this workspace" });
    }
    const filter = { workspace: req.query.workspace };
    if (["todo", "in-progress", "done"].includes(req.query.status)) filter.status = req.query.status;
    if (["low", "medium", "high"].includes(req.query.priority)) filter.priority = req.query.priority;
    if (["engineering", "quality", "product", "marketing", "operations"].includes(req.query.workstream)) {
      filter.workstream = req.query.workstream;
    }
    if (req.query.assignee) filter.assignee = req.query.assignee;
    if (req.query.search) {
      const safeSearch = String(req.query.search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.title = { $regex: safeSearch, $options: "i" };
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const allowedSort = ["createdAt", "updatedAt", "dueDate", "title", "priority"];
    const sortField = allowedSort.includes(req.query.sort) ? req.query.sort : "createdAt";
    const sortDirection = req.query.order === "asc" ? 1 : -1;
    const [tasks, total] = await Promise.all([
      Task.find(filter).populate("owner", "name email").populate("assignee", "name email")
        .sort({ [sortField]: sortDirection }).skip((page - 1) * limit).limit(limit),
      Task.countDocuments(filter),
    ]);
    res.json({ count: tasks.length, total, page, pages: Math.ceil(total / limit), tasks });
  } catch (error) {
    next(error);
  }
});

router.post("/", upload.single("attachment"), async (req, res, next) => {
  try {
    const workspace = await memberWorkspace(req.body.workspace, req.user._id);
    if (!workspace) {
      return res.status(403).json({ message: "You are not a member of this workspace" });
    }
    if (!assigneeIsMember(workspace, req.body.assignee)) {
      return res.status(400).json({ message: "Assignee must belong to this workspace" });
    }
    const task = await Task.create({
      workspace: req.body.workspace,
      owner: req.user._id,
      assignee: req.body.assignee || null,
      workstream: req.body.workstream,
      title: req.body.title,
      description: req.body.description,
      status: req.body.status,
      priority: req.body.priority,
      dueDate: req.body.dueDate || null,
      attachments: req.file ? [{
        name: req.file.originalname,
        filename: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
      }] : [],
    });
    await Activity.create({ task: task._id, workspace: task.workspace, actor: req.user._id, action: "created this task" });
    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
});

router.get("/export", async (req, res, next) => {
  try {
    if (!req.query.workspace) return res.status(400).json({ message: "workspace query parameter is required" });
    if (!(await memberWorkspace(req.query.workspace, req.user._id))) {
      return res.status(403).json({ message: "You are not a member of this workspace" });
    }
    const tasks = await Task.find({ workspace: req.query.workspace }).populate("assignee", "name");
    const escape = (value) => {
      const cell = String(value ?? "");
      const safe = /^\s*[=+\-@]/.test(cell) ? `'${cell}` : cell;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [["Title", "Description", "Status", "Priority", "Workstream", "Assignee", "Due Date"]];
    tasks.forEach((task) => rows.push([
      task.title, task.description, task.status, task.priority, task.workstream,
      task.assignee?.name || "", task.dueDate ? task.dueDate.toISOString().slice(0, 10) : "",
    ]));
    const csv = rows.map((row) => row.map(escape).join(",")).join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="tasks.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id).populate("owner", "name email").populate("assignee", "name email");
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!(await memberWorkspace(task.workspace, req.user._id))) return res.status(403).json({ message: "Forbidden" });
    res.json(task);
  } catch (error) {
    next(error);
  }
});

router.get("/:id/attachments/:filename", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!(await memberWorkspace(task.workspace, req.user._id))) return res.status(403).json({ message: "Forbidden" });
    const attachment = task.attachments.find((item) => item.filename === req.params.filename);
    if (!attachment) return res.status(404).json({ message: "Attachment not found" });
    res.download(path.join(uploadDir, attachment.filename), attachment.name);
  } catch (error) {
    next(error);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const existing = await Task.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Task not found" });
    const workspace = await memberWorkspace(existing.workspace, req.user._id);
    if (!workspace) return res.status(403).json({ message: "Forbidden" });
    if (!assigneeIsMember(workspace, req.body.assignee)) {
      return res.status(400).json({ message: "Assignee must belong to this workspace" });
    }
    const previousStatus = existing.status;
    Object.assign(existing, {
      title: req.body.title,
      description: req.body.description,
      status: req.body.status,
      priority: req.body.priority,
      assignee: req.body.assignee || null,
      workstream: req.body.workstream,
      dueDate: req.body.dueDate || null,
    });
    await existing.save();
    await Activity.create({
      task: existing._id,
      workspace: existing.workspace,
      actor: req.user._id,
      action: previousStatus !== existing.status ? `changed status to ${existing.status}` : "updated this task",
    });
    res.json(existing);
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/status", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!(await memberWorkspace(task.workspace, req.user._id))) return res.status(403).json({ message: "Forbidden" });
    task.status = req.body.status;
    await task.save();
    await Activity.create({ task: task._id, workspace: task.workspace, actor: req.user._id, action: `moved this task to ${task.status}` });
    res.json(task);
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!(await memberWorkspace(task.workspace, req.user._id))) return res.status(403).json({ message: "Forbidden" });
    await task.deleteOne();
    await Activity.deleteMany({ task: task._id });
    await Promise.all(task.attachments.map(async (attachment) => {
      try {
        await fs.promises.unlink(path.join(uploadDir, attachment.filename));
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

module.exports = router;
