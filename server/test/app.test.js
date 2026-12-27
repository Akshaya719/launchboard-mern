const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");

test("GET /api/health reports service health", async () => {
  const response = await request(app).get("/api/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.ok(response.body.timestamp);
});

test("unknown API routes return a clear 404 response", async () => {
  const response = await request(app).get("/api/unknown");
  assert.equal(response.status, 404);
  assert.match(response.body.message, /not found/i);
});

test("task APIs require an authenticated workspace member", async () => {
  const response = await request(app).get("/api/tasks?workspace=000000000000000000000001");
  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Authentication required");
});

test("registration validates passwords before attempting persistence", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test User", email: "test@example.com", password: "short" });
  assert.equal(response.status, 400);
});
