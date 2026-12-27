import React, { useEffect, useMemo, useState } from "react";
import { authApi, taskApi, workspaceApi } from "./api";

const columns = [
  ["todo", "To do"],
  ["in-progress", "In progress"],
  ["done", "Done"],
];

const blankTask = { title: "", description: "", priority: "medium", workstream: "engineering", dueDate: "", assignee: "" };

function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [workspaces, setWorkspaces] = useState([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [tasks, setTasks] = useState([]);
  const [activity, setActivity] = useState([]);
  const [taskForm, setTaskForm] = useState(blankTask);
  const [editingTaskId, setEditingTaskId] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [attachment, setAttachment] = useState(null);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [workstreamFilter, setWorkstreamFilter] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState("");
  const [dragId, setDragId] = useState("");

  async function loadWorkspaces() {
    const data = await workspaceApi.list();
    setWorkspaces(data.workspaces);
    if (!workspaceId && data.workspaces[0]) setWorkspaceId(data.workspaces[0]._id);
  }

  async function loadTasks() {
    if (!workspaceId) return;
    const params = { workspace: workspaceId, search, priority, workstream: workstreamFilter, sort, page, limit: 30 };
    const data = await taskApi.list(params);
    setTasks(data.tasks);
    setPages(data.pages);
    const activityResponse = await fetch(`/api/activity?workspace=${workspaceId}`, { credentials: "include" });
    const activityData = await activityResponse.json();
    if (!activityResponse.ok) throw new Error(activityData.message || "Could not load activity");
    setActivity(activityData.activity);
  }

  useEffect(() => {
    authApi.me().then(({ user }) => {
      setUser(user);
      return loadWorkspaces();
    }).catch(() => setUser(null)).finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (workspaceId) loadTasks().catch((err) => setError(err.message));
  }, [workspaceId, search, priority, workstreamFilter, sort, page]);

  const grouped = useMemo(() => Object.fromEntries(columns.map(([key]) => [
    key,
    tasks.filter((task) => task.status === key),
  ])), [tasks]);
  const activeWorkspace = workspaces.find((item) => item._id === workspaceId);
  const currentMembership = activeWorkspace?.members?.find((member) =>
    (member.user?._id || member.user) === user?.id
  );

  async function submitAuth(event) {
    event.preventDefault();
    setError("");
    try {
      const data = authMode === "login"
        ? await authApi.login(authForm)
        : await authApi.register(authForm);
      setUser(data.user);
      await loadWorkspaces();
    } catch (err) {
      setError(err.message);
    }
  }

  async function logout() {
    try {
      await authApi.logout();
      setUser(null);
      setTasks([]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTask(event) {
    event.preventDefault();
    setError("");
    try {
      if (editingTaskId) {
        await taskApi.update(editingTaskId, { ...taskForm, status: tasks.find((task) => task._id === editingTaskId)?.status || "todo" });
      } else {
        const formData = new FormData();
        Object.entries({ ...taskForm, workspace: workspaceId, status: "todo" }).forEach(([key, value]) => formData.append(key, value));
        if (attachment) formData.append("attachment", attachment);
        await taskApi.create(formData);
      }
      setTaskForm(blankTask);
      setEditingTaskId("");
      setAttachment(null);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  function editTask(task) {
    setEditingTaskId(task._id);
    setTaskForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      workstream: task.workstream || "engineering",
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
      assignee: task.assignee?._id || task.assignee || "",
    });
  }

  async function inviteMember(event) {
    event.preventDefault();
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not invite member");
      setWorkspaces(workspaces.map((item) => item._id === workspaceId ? data : item));
      setInviteEmail("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function createWorkspace(event) {
    event.preventDefault();
    try {
      const workspace = await workspaceApi.create(workspaceName);
      setWorkspaceId(workspace._id);
      setWorkspaceName("");
      await loadWorkspaces();
    } catch (err) {
      setError(err.message);
    }
  }

  async function moveTask(taskId, status) {
    try {
      await taskApi.updateStatus(taskId, status);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try {
      await taskApi.remove(task._id);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  function onDrop(status) {
    if (dragId) moveTask(dragId, status);
    setDragId("");
  }

  async function exportCsv() {
    try {
      const response = await fetch(`/api/tasks/export?workspace=${workspaceId}`, { credentials: "include" });
      if (!response.ok) throw new Error("Could not export tasks");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "launchboard-tasks.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!authChecked) return <main className="loading">Loading LaunchBoard...</main>;

  if (!user) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand auth-brand"><span className="brand-mark">L</span><span>LaunchBoard</span></div>
          <p className="eyebrow">Product launch readiness</p>
          <h1>{authMode === "login" ? "Welcome back" : "Create your account"}</h1>
          {error && <div className="alert">{error}</div>}
          <form onSubmit={submitAuth}>
            {authMode === "register" && (
              <label>Name<input required value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} /></label>
            )}
            <label>Email<input type="email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} /></label>
            <label>Password<input type="password" required minLength="8" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} /></label>
            <button className="button primary" type="submit">{authMode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          <button className="text-button" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>
            {authMode === "login" ? "New here? Create an account" : "Already registered? Sign in"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">L</span><span>LaunchBoard</span></div>
        <label className="workspace-label">Workspace
          <select value={workspaceId} onChange={(e) => { setWorkspaceId(e.target.value); setPage(1); }}>
            {workspaces.map((workspace) => <option key={workspace._id} value={workspace._id}>{workspace.name}</option>)}
          </select>
        </label>
        <button className="nav-item active"><span>▦</span> Kanban board</button>
        <div className="sidebar-bottom">
          <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
          <button className="text-button" onClick={logout}>Sign out</button>
        </div>
      </aside>

      <section className="content board-content">
        <header className="page-header">
          <div><p className="eyebrow">Launch readiness workspace</p><h1>Launch board</h1></div>
          <button className="button secondary" onClick={exportCsv}>Export CSV</button>
        </header>

        {error && <div className="alert">{error}</div>}

        <div className="board-toolbar">
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search tasks..." />
          <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }}>
            <option value="">All priorities</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
          </select>
          <select value={workstreamFilter} onChange={(e) => { setWorkstreamFilter(e.target.value); setPage(1); }}>
            <option value="">All workstreams</option><option value="engineering">Engineering</option>
            <option value="quality">Quality assurance</option><option value="product">Product</option>
            <option value="marketing">Marketing</option><option value="operations">Operations</option>
          </select>
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="createdAt">Newest</option><option value="dueDate">Due date</option><option value="title">Title</option><option value="priority">Priority</option>
          </select>
        </div>

        <div className="board-layout">
          <section className="kanban">
            {columns.map(([key, label]) => (
              <div className="kanban-column" key={key} onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(key)}>
                <header><h2>{label}</h2><span>{grouped[key].length}</span></header>
                {grouped[key].map((task) => (
                  <article
                    className="kanban-card"
                    key={task._id}
                    draggable
                    onDragStart={() => setDragId(task._id)}
                  >
                    <div className="card-top"><span className={`badge ${task.priority}`}>{task.priority}</span><span className="card-buttons"><button onClick={() => editTask(task)}>Edit</button><button aria-label={`Delete ${task.title}`} onClick={() => deleteTask(task)}>×</button></span></div>
                    <span className="workstream">{task.workstream || "engineering"}</span>
                    <h3>{task.title}</h3>
                    {task.description && <p>{task.description}</p>}
                    {task.dueDate && <small>Due {new Date(task.dueDate).toLocaleDateString()}</small>}
                    {task.assignee?.name && <small className="assignee">Assigned to {task.assignee.name}</small>}
                    <select className="card-status" aria-label={`Move ${task.title}`} value={task.status} onChange={(e) => moveTask(task._id, e.target.value)}>
                      <option value="todo">To do</option><option value="in-progress">In progress</option><option value="done">Done</option>
                    </select>
                    {task.attachments?.map((file) => (
                      <a className="attachment-link" key={file.filename} href={`/api/tasks/${task._id}/attachments/${file.filename}`}>{file.name}</a>
                    ))}
                  </article>
                ))}
              </div>
            ))}
          </section>

          <aside className="right-panel">
            <form className="quick-add" onSubmit={createTask}>
              <h2>Add task</h2>
              <input required maxLength="100" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} placeholder="Task title" />
              <textarea maxLength="500" value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} placeholder="Description" />
              <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                <option value="low">Low priority</option><option value="medium">Medium priority</option><option value="high">High priority</option>
              </select>
              <select value={taskForm.workstream} onChange={(e) => setTaskForm({ ...taskForm, workstream: e.target.value })}>
                <option value="engineering">Engineering</option><option value="quality">Quality assurance</option>
                <option value="product">Product</option><option value="marketing">Marketing</option><option value="operations">Operations</option>
              </select>
              <select value={taskForm.assignee} onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}>
                <option value="">Unassigned</option>
                {(workspaces.find((item) => item._id === workspaceId)?.members || []).map((member) => {
                  const person = typeof member.user === "object" ? member.user : null;
                  return person ? <option value={person._id} key={person._id}>{person.name} ({member.role})</option> : null;
                })}
              </select>
              <input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
              {!editingTaskId && <input type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" onChange={(e) => setAttachment(e.target.files?.[0] || null)} />}
              <button className="button primary" type="submit">{editingTaskId ? "Save changes" : "Add to board"}</button>
              {editingTaskId && <button className="button secondary" type="button" onClick={() => { setEditingTaskId(""); setTaskForm(blankTask); }}>Cancel edit</button>}
            </form>
            {["owner", "admin"].includes(currentMembership?.role) && (
              <form className="quick-add invite-form" onSubmit={inviteMember}>
                <h2>Invite teammate</h2>
                <input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="Teammate email" />
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  <option value="member">Member</option><option value="admin">Admin</option>
                </select>
                <button className="button secondary" type="submit">Add to workspace</button>
              </form>
            )}
            <form className="quick-add" onSubmit={createWorkspace}>
              <h2>New workspace</h2>
              <input required maxLength="80" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Workspace name" />
              <button className="button secondary" type="submit">Create workspace</button>
            </form>
            <div className="activity">
              <h2>Recent activity</h2>
              {activity.length === 0 ? <p>No activity yet</p> : activity.map((item) => (
                <p key={item._id}><strong>{item.actor?.name || "A member"}</strong> {item.action}</p>
              ))}
            </div>
          </aside>
        </div>
        <div className="pagination">
          <button className="button secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {Math.max(1, pages)}</span>
          <button className="button secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </section>
    </main>
  );
}

export default App;
