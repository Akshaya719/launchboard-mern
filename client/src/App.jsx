import { useEffect, useMemo, useState } from "react";
import { taskApi } from "./api";

const emptyForm = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  dueDate: "",
};

function App() {
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadTasks() {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      const data = await taskApi.list(params);
      setTasks(data.tasks);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [statusFilter, priorityFilter]);

  useEffect(() => {
    const timer = setTimeout(loadTasks, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const stats = useMemo(() => ({
    total: tasks.length,
    active: tasks.filter((task) => task.status === "in-progress").length,
    done: tasks.filter((task) => task.status === "done").length,
  }), [tasks]);

  function editTask(task) {
    setEditingId(task._id);
    setForm({
      title: task.title,
      description: task.description || "",
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      if (editingId) await taskApi.update(editingId, form);
      else await taskApi.create(form);
      resetForm();
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeStatus(task, status) {
    try {
      await taskApi.updateStatus(task._id, status);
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

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">T</span><span>TaskFlow</span></div>
        <nav>
          <button className="nav-item active"><span>◫</span> My Tasks</button>
        </nav>
      </aside>

      <section className="content">
        <header className="page-header">
          <div>
            <p className="eyebrow">Workspace</p>
            <h1>My Tasks</h1>
          </div>
          <div className="avatar">BA</div>
        </header>

        {error && <div className="alert" role="alert">{error}</div>}

        <div className="stats">
          <article><span>Total tasks</span><strong>{stats.total}</strong></article>
          <article><span>In progress</span><strong>{stats.active}</strong></article>
          <article><span>Completed</span><strong>{stats.done}</strong></article>
        </div>

        <div className="workspace">
          <form className="task-form" onSubmit={handleSubmit}>
            <h2>{editingId ? "Edit task" : "Create task"}</h2>
            <label>Title
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength="100" required placeholder="What needs to be done?" />
            </label>
            <label>Description
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength="500" placeholder="Add useful details" />
            </label>
            <div className="form-row">
              <label>Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="todo">To do</option>
                  <option value="in-progress">In progress</option>
                  <option value="done">Done</option>
                </select>
              </label>
              <label>Priority
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            <label>Due date
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </label>
            <div className="form-actions">
              {editingId && <button type="button" className="button secondary" onClick={resetForm}>Cancel</button>}
              <button className="button primary" type="submit">{editingId ? "Save changes" : "Add task"}</button>
            </div>
          </form>

          <section className="task-panel">
            <div className="toolbar">
              <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks..." />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All statuses</option>
                <option value="todo">To do</option>
                <option value="in-progress">In progress</option>
                <option value="done">Done</option>
              </select>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
                <option value="">All priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            {loading ? <p className="empty">Loading tasks...</p> : (
              <div className="task-list">
                {tasks.length === 0 ? <p className="empty">No tasks found. Create one to get started.</p> : tasks.map((task) => (
                  <article className={`task-card ${task.status}`} key={task._id}>
                    <div className="task-main">
                      <button className="check" aria-label={`Mark ${task.title} done`} onClick={() => changeStatus(task, task.status === "done" ? "todo" : "done")}>
                        {task.status === "done" ? "✓" : ""}
                      </button>
                      <div>
                        <h3>{task.title}</h3>
                        {task.description && <p>{task.description}</p>}
                        <div className="task-meta">
                          <span className={`badge ${task.priority}`}>{task.priority}</span>
                          {task.dueDate && <span>Due {new Date(task.dueDate).toLocaleDateString()}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="task-actions">
                      <select aria-label="Task status" value={task.status} onChange={(e) => changeStatus(task, e.target.value)}>
                        <option value="todo">To do</option>
                        <option value="in-progress">In progress</option>
                        <option value="done">Done</option>
                      </select>
                      <button onClick={() => editTask(task)}>Edit</button>
                      <button className="delete" onClick={() => deleteTask(task)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}

export default App;
