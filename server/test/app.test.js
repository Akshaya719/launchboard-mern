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
