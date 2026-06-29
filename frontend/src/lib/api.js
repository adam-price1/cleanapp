const BASE = import.meta.env.VITE_API_URL || "";

async function request(url, options) {
  const res = await fetch(`${BASE}${url}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

export const api = {
  users: () => request("/api/users"),
  chores: {
    list: (range) => {
      const qs = range ? `?start=${range.start}&end=${range.end}` : "";
      return request(`/api/chores${qs}`);
    },
    create: (payload) =>
      request("/api/chores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    update: (id, payload) =>
      request(`/api/chores/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    remove: (id) => request(`/api/chores/${id}`, { method: "DELETE" }),
  },
};
