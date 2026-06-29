import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./lib/api.js";
import {
  addDays,
  formatWeekRange,
  startOfWeekMon,
  toYMD,
} from "./lib/dates.js";
import Toast from "./components/Toast.jsx";

const EMPTY_FORM = {
  title: "",
  assignee: "Adam",
  date: toYMD(new Date()),
  type: "Dinner",
};

export default function App() {
  const [users, setUsers] = useState(["Adam", "Mike"]);
  const [weekStart, setWeekStart] = useState(startOfWeekMon(new Date()));
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });

  const notify = useCallback((message, type = "info") => {
    setToast({ message, type });
  }, []);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const range = useMemo(
    () => ({ start: toYMD(weekDays[0]), end: toYMD(weekDays[6]) }),
    [weekDays]
  );

  const refreshTasks = useCallback(async () => {
    setLoading(true);
    try {
      setTasks(await api.chores.list(range));
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [range, notify]);

  useEffect(() => {
    api.users()
      .then((list) => {
        setUsers(list);
        setForm((f) => ({ ...f, assignee: list[0] || f.assignee }));
      })
      .catch((err) => notify(err.message, "error"));
  }, [notify]);

  useEffect(() => {
    refreshTasks();
  }, [refreshTasks]);

  const stats = useMemo(() => {
    const active = tasks.filter((t) => t.type !== "NoDinner");
    const done = active.filter((t) => t.done).length;
    const dinners = active.filter((t) => t.type === "Dinner").length;
    const ownDays = tasks.filter((t) => t.type === "NoDinner").length;
    return { total: active.length, done, dinners, ownDays };
  }, [tasks]);

  const tasksByDate = useMemo(() => {
    const map = Object.fromEntries(weekDays.map((d) => [toYMD(d), []]));
    for (const t of tasks) {
      if (map[t.date]) map[t.date].push(t);
    }
    return map;
  }, [tasks, weekDays]);

  const addTask = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.chores.create({
        ...form,
        title:
          form.title.trim() ||
          (form.type === "Dinner" ? "Dinner" : "Untitled Task"),
        done: false,
      });
      setForm((f) => ({ ...f, title: "" }));
      notify("Added to the calendar.", "success");
      await refreshTasks();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleDone = async (task) => {
    try {
      await api.chores.update(task.id, { done: !task.done });
      await refreshTasks();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this item?")) return;
    try {
      await api.chores.remove(id);
      notify("Removed from the calendar.", "success");
      await refreshTasks();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const makeOwnDay = async (date) => {
    setSubmitting(true);
    try {
      await api.chores.create({ date, type: "NoDinner", title: "Make your own" });
      notify("Marked as make-your-own day.", "success");
      await refreshTasks();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app">
      <div className="bg-shape bg-shape-a" aria-hidden="true" />
      <div className="bg-shape bg-shape-b" aria-hidden="true" />

      <div className="wrap">
        <header className="header">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              📅
            </div>
            <div>
              <p className="eyebrow">Household planner</p>
              <h1>Chores Calendar</h1>
            </div>
          </div>

          <div className="week-nav">
            <button
              type="button"
              className="nav-btn"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
              aria-label="Previous week"
            >
              ←
            </button>
            <div className="week-label">{formatWeekRange(weekDays)}</div>
            <button
              type="button"
              className="nav-btn"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
              aria-label="Next week"
            >
              →
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setWeekStart(startOfWeekMon(new Date()))}
            >
              Today
            </button>
          </div>
        </header>

        <section className="stats">
          <article className="stat">
            <span className="stat-value">{stats.done}/{stats.total || 0}</span>
            <span className="stat-label">Completed</span>
          </article>
          <article className="stat">
            <span className="stat-value">{stats.dinners}</span>
            <span className="stat-label">Dinners</span>
          </article>
          <article className="stat">
            <span className="stat-value">{stats.ownDays}/4</span>
            <span className="stat-label">Own days</span>
          </article>
          <article className="stat">
            <span className="stat-value">{users.join(" & ")}</span>
            <span className="stat-label">Team</span>
          </article>
        </section>

        <form className="card add-form" onSubmit={addTask}>
          <div className="card-head">
            <h2>Add to calendar</h2>
            <p>Plan dinners and chores for the week ahead.</p>
          </div>

          <div className="grid-4">
            <label>
              Type
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="Dinner">Dinner</option>
                <option value="Other">Other chore</option>
              </select>
            </label>

            <label>
              Title
              <input
                placeholder={
                  form.type === "Dinner" ? "Dinner (optional)" : "e.g. Do dishes"
                }
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>

            <label>
              Assign to
              <select
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
              >
                {users.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </label>
          </div>

          <div className="row">
            <button className="btn" type="submit" disabled={submitting}>
              {submitting ? "Saving…" : "Add task"}
            </button>
            <button
              type="button"
              className="btn ghost"
              disabled={submitting}
              onClick={() => makeOwnDay(form.date)}
            >
              Make your own
            </button>
          </div>
        </form>

        <section className="card calendar-card">
          <div className="card-head">
            <h2>This week</h2>
            <p>{loading ? "Loading tasks…" : "Tap a checkbox when something is done."}</p>
          </div>

          <div className={`calendar ${loading ? "loading" : ""}`}>
            {weekDays.map((d) => {
              const ymd = toYMD(d);
              const dayTasks = (tasksByDate[ymd] || []).sort((a, b) =>
                a.type.localeCompare(b.type)
              );
              const isToday = toYMD(new Date()) === ymd;
              const hasOwnDay = dayTasks.some((t) => t.type === "NoDinner");
              const visibleTasks = dayTasks.filter((t) => t.type !== "NoDinner");

              return (
                <article
                  className={`day ${isToday ? "today" : ""} ${hasOwnDay ? "own-day" : ""}`}
                  key={ymd}
                >
                  <div className="day-head">
                    <div>
                      <div className="dow">
                        {d.toLocaleDateString(undefined, { weekday: "long" })}
                      </div>
                      <div className="date-sub">
                        {d.toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </div>
                    </div>
                    <div className="date-pill">{d.getDate()}</div>
                  </div>

                  {hasOwnDay && (
                    <div className="badge nodin">Make your own</div>
                  )}

                  <div className="list">
                    {visibleTasks.length === 0 && !hasOwnDay && (
                      <p className="empty-day">Nothing planned</p>
                    )}

                    {visibleTasks.map((t) => (
                      <div
                        className={`item ${t.type === "Dinner" ? "dinner" : "other"} ${t.done ? "completed" : ""}`}
                        key={t.id}
                      >
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={!!t.done}
                            onChange={() => toggleDone(t)}
                          />
                          <span className={t.done ? "done" : ""}>
                            <span className="item-icon" aria-hidden="true">
                              {t.type === "Dinner" ? "🍽️" : "✓"}
                            </span>
                            <span className="item-copy">
                              <strong>{t.title}</strong>
                              <em>{t.assignee}</em>
                            </span>
                          </span>
                        </label>
                        <button
                          type="button"
                          className="x"
                          onClick={() => remove(t.id)}
                          aria-label={`Delete ${t.title}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />
    </div>
  );
}
