require("dotenv").config();
process.env.JWT_SECRET ||= "test-only-signing-secret-that-is-long-enough";

const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../src/app");

const databaseUri = new URL(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/taskflow");
databaseUri.pathname = `/taskflow_test_${process.pid}`;

before(async () => {
  await mongoose.connect(databaseUri.toString());
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("registration, workspace access, task workflow, CSV export and attachment round-trip", async () => {
  const owner = request.agent(app);
  const teammate = request.agent(app);
  const outsider = request.agent(app);
  const ownerEmail = `owner-${process.pid}@example.test`;
  const teammateEmail = `member-${process.pid}@example.test`;

  const registration = await owner.post("/api/auth/register").send({
    name: "Launch Owner",
    email: ownerEmail,
    password: "A-strong-test-password",
  });
  assert.equal(registration.status, 201);
  const workspaceId = registration.body.workspace._id;

  const secondRegistration = await teammate.post("/api/auth/register").send({
    name: "QA Member",
    email: teammateEmail,
    password: "Another-strong-password",
  });
  assert.equal(secondRegistration.status, 201);

  const outsiderRegistration = await outsider.post("/api/auth/register").send({
    name: "Outside User",
    email: `outside-${process.pid}@example.test`,
    password: "A-third-strong-password",
  });
  assert.equal(outsiderRegistration.status, 201);

  const invite = await owner.post(`/api/workspaces/${workspaceId}/members`).send({ email: teammateEmail });
  assert.equal(invite.status, 201);
  assert.equal((await teammate.post(`/api/workspaces/${workspaceId}/members`).send({ email: ownerEmail })).status, 403);

  const taskResponse = await owner
    .post("/api/tasks")
    .field("workspace", workspaceId)
    .field("title", "Verify launch checklist")
    .field("description", "Confirm release candidate is ready")
    .field("priority", "high")
    .field("workstream", "quality")
    .attach("attachment", Buffer.from("smoke test evidence"), {
      filename: "evidence.txt",
      contentType: "text/plain",
    });
  assert.equal(taskResponse.status, 201);
  const taskId = taskResponse.body._id;
  assert.equal(taskResponse.body.workstream, "quality");
  assert.equal(taskResponse.body.attachments.length, 1);
  assert.equal((await outsider.get(`/api/tasks?workspace=${workspaceId}`)).status, 403);

  const list = await teammate.get(`/api/tasks?workspace=${workspaceId}&page=1&limit=10&sort=title`);
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.tasks[0].title, "Verify launch checklist");

  const update = await teammate.patch(`/api/tasks/${taskId}/status`).send({ status: "done" });
  assert.equal(update.status, 200);
  assert.equal(update.body.status, "done");

  const history = await teammate.get(`/api/activity?workspace=${workspaceId}`);
  assert.equal(history.status, 200);
  assert.ok(history.body.activity.some((event) => event.action.includes("done")));

  const file = await teammate.get(`/api/tasks/${taskId}/attachments/${taskResponse.body.attachments[0].filename}`);
  assert.equal(file.status, 200);
  assert.match(file.body.toString(), /smoke test evidence/);

  const edit = await teammate.put(`/api/tasks/${taskId}`).send({
    title: "=1+1",
    description: "Release evidence",
    status: "done",
    priority: "high",
    workstream: "quality",
  });
  assert.equal(edit.status, 200);
  assert.equal(edit.body.title, "=1+1");

  const csv = await owner.get(`/api/tasks/export?workspace=${workspaceId}`);
  assert.equal(csv.status, 200);
  assert.match(csv.text, /Workstream/);
  assert.match(csv.text, /quality/);
  assert.match(csv.text, /"'=1\+1"/);

  await owner.post("/api/auth/logout");
  const denied = await owner.get(`/api/tasks?workspace=${workspaceId}`);
  assert.equal(denied.status, 401);

  const removed = await teammate.delete(`/api/tasks/${taskId}`);
  assert.equal(removed.status, 204);
  assert.equal((await teammate.get(`/api/tasks/${taskId}`)).status, 404);
});
