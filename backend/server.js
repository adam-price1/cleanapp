import express from "express";
import fs from "fs";
import path from "path";
import cors from "cors";
import { fileURLToPath } from "url";
import { nanoid } from "nanoid";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, "data.json");
const FRONTEND_DIST = path.join(__dirname, "../frontend/dist");

const VALID_TYPES = new Set(["Dinner", "Other", "NoDinner"]);
const MAX_OWN_DAYS_PER_WEEK = 4;

function readData() {
  try {
    const db = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    if (!Array.isArray(db.users)) db.users = ["Adam", "Mike"];
    if (!Array.isArray(db.chores)) db.chores = [];
    return db;
  } catch {
    const seed = { users: ["Adam", "Mike"], chores: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function startOfWeekMon(dateStr) {
  const d = new Date(`${dateStr}T12:00:00`);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function endOfWeekMon(dateStr) {
  const start = new Date(`${startOfWeekMon(dateStr)}T12:00:00`);
  start.setDate(start.getDate() + 6);
  return start.toISOString().slice(0, 10);
}

function countOwnDaysInWeek(chores, dateStr) {
  const start = startOfWeekMon(dateStr);
  const end = endOfWeekMon(dateStr);
  return chores.filter(
    (t) => t.type === "NoDinner" && t.date >= start && t.date <= end
  ).length;
}

function normalizeChore(body, db) {
  const type = VALID_TYPES.has(body.type) ? body.type : "Other";
  const date = body.date;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { error: "A valid date is required." };
  }

  if (type === "NoDinner") {
    if (countOwnDaysInWeek(db.chores, date) >= MAX_OWN_DAYS_PER_WEEK) {
      return {
        error: `Limit: only ${MAX_OWN_DAYS_PER_WEEK} "Make your own" days allowed per week.`,
      };
    }
    return {
      date,
      type,
      title: "Make your own",
      assignee: null,
      done: false,
    };
  }

  const assignee = db.users.includes(body.assignee)
    ? body.assignee
    : db.users[0];

  return {
    date,
    type,
    title:
      body.title?.trim() ||
      (type === "Dinner" ? "Dinner" : "Untitled Task"),
    assignee,
    done: Boolean(body.done),
  };
}

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/users", (_req, res) => res.json(readData().users));

app.get("/api/chores", (req, res) => {
  const { start, end } = req.query;
  let items = readData().chores;
  if (start && end) {
    items = items.filter((t) => t.date >= start && t.date <= end);
  }
  res.json(items);
});

app.post("/api/chores", (req, res) => {
  const db = readData();
  const normalized = normalizeChore(req.body, db);
  if (normalized.error) return res.status(400).json({ error: normalized.error });

  const item = {
    id: nanoid(10),
    createdAt: new Date().toISOString(),
    ...normalized,
  };

  db.chores.push(item);
  writeData(db);
  res.status(201).json(item);
});

app.put("/api/chores/:id", (req, res) => {
  const db = readData();
  const task = db.chores.find((x) => x.id === req.params.id);
  if (!task) return res.status(404).json({ error: "Not found" });

  if ("done" in req.body) task.done = Boolean(req.body.done);
  if ("title" in req.body && task.type !== "NoDinner") {
    task.title = req.body.title?.trim() || task.title;
  }
  if ("assignee" in req.body && task.type !== "NoDinner") {
    task.assignee = db.users.includes(req.body.assignee)
      ? req.body.assignee
      : task.assignee;
  }

  writeData(db);
  res.json(task);
});

app.delete("/api/chores/:id", (req, res) => {
  const db = readData();
  const before = db.chores.length;
  db.chores = db.chores.filter((x) => x.id !== req.params.id);
  if (db.chores.length === before) {
    return res.status(404).json({ error: "Not found" });
  }
  writeData(db);
  res.json({ success: true });
});

if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(FRONTEND_DIST, "index.html"));
  });
}

const PORT = process.env.PORT || 10000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
