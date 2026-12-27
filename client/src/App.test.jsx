import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi, taskApi, workspaceApi } from "./api";
import App from "./App";

vi.mock("./api", () => ({
  authApi: {
    me: vi.fn(() => Promise.reject(new Error("Unauthenticated"))),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
  workspaceApi: { list: vi.fn(() => Promise.resolve({ workspaces: [] })) },
  taskApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), updateStatus: vi.fn() },
}));

afterEach(() => vi.clearAllMocks());

beforeEach(() => {
  authApi.me.mockRejectedValue(new Error("Unauthenticated"));
  workspaceApi.list.mockResolvedValue({ workspaces: [] });
  taskApi.list.mockResolvedValue({ tasks: [], pages: 1 });
  taskApi.update.mockResolvedValue({});
});

describe("TaskFlow authentication screen", () => {
  it("renders sign-in controls for an unauthenticated visitor", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  it("switches from sign-in to account registration", async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "New here? Create an account" }));
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByLabelText("Name")).toBeTruthy();
  });

  it("loads a workspace board and saves an edited release checklist item", async () => {
    const user = { id: "user-1", name: "Launch Owner", email: "owner@example.test" };
    const task = {
      _id: "task-1",
      title: "Verify rollout",
      description: "Test the release candidate",
      status: "todo",
      priority: "high",
      workstream: "quality",
      dueDate: null,
      assignee: null,
    };
    authApi.me.mockResolvedValue({ user });
    workspaceApi.list.mockResolvedValue({
      workspaces: [{
        _id: "workspace-1",
        name: "Launch workspace",
        members: [{ user: { _id: user.id }, role: "owner" }],
      }],
    });
    taskApi.list.mockResolvedValue({ tasks: [task], pages: 1 });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ activity: [] }),
    });

    render(<App />);
    expect(await screen.findByRole("heading", { name: "Launch board" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Verify rollout" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByPlaceholderText("Task title"), { target: { value: "Verify production rollout" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("heading", { name: "Launch board" })).toBeTruthy();
    expect(taskApi.update).toHaveBeenCalledWith("task-1", expect.objectContaining({
      title: "Verify production rollout",
      workstream: "quality",
    }));
  });
});
