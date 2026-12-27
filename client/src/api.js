const API_URL = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = { ...options.headers };
  if (!isFormData) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers,
    ...options,
  });

  if (response.status === 204) return null;

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export const taskApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/tasks${query ? `?${query}` : ""}`);
  },
  create: (task) => request("/tasks", {
    method: "POST",
    body: task instanceof FormData ? task : JSON.stringify(task),
  }),
  update: (id, task) => request(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(task) }),
  updateStatus: (id, status) =>
    request(`/tasks/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  remove: (id) => request(`/tasks/${id}`, { method: "DELETE" }),
};

export const authApi = {
  me: () => request("/auth/me"),
  register: (data) => request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  login: (data) => request("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  logout: () => request("/auth/logout", { method: "POST" }),
};

export const workspaceApi = {
  list: () => request("/workspaces"),
  create: (name) => request("/workspaces", { method: "POST", body: JSON.stringify({ name }) }),
};
