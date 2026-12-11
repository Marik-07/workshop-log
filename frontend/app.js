/* Workshop Log — frontend.
   Works in two modes:
   1. API mode  — set API_BASE to your running backend (see backend/server.js).
   2. Local mode — no backend needed, entries are kept in this browser.
   When the frontend is served by the backend itself, leave API_BASE as "" and
   the page will talk to the same origin automatically. */

const API_BASE = "";
const STORAGE_KEY = "workshop-log/entries/v1";

const WORKSHOPS = [
  "Git & GitHub",
  "Frontend",
  "Backend",
  "Deployment",
  "Robotics",
  "Mentor session",
];

const SEED = [
  {
    id: "seed-1",
    workshop: "Git & GitHub",
    title: "Created a feature branch, pushed commits and merged a pull request",
    tags: ["git", "branching", "code review"],
    status: "done",
  },
  {
    id: "seed-2",
    workshop: "Frontend",
    title: "Built this page: layout, responsive grid and the filtering logic",
    tags: ["html", "css", "javascript"],
    status: "done",
  },
  {
    id: "seed-3",
    workshop: "Backend",
    title: "Wrote a REST API with no dependencies on top of the node:http module",
    tags: ["node.js", "rest", "json"],
    status: "done",
  },
];

let entries = [];
let filter = "all";
let query = "";
let mode = "local";

const el = {
  form: document.getElementById("entry-form"),
  note: document.getElementById("form-note"),
  entries: document.getElementById("entries"),
  empty: document.getElementById("empty"),
  chips: document.getElementById("chips"),
  search: document.getElementById("search"),
  source: document.getElementById("source"),
};

/* ---------- storage ---------- */

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn("local storage unavailable", err);
  }
  return SEED.slice();
}

function saveLocal() {
  if (mode !== "local") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (err) {
    console.warn("could not save locally", err);
  }
}

/* ---------- api ---------- */

async function api(path, options) {
  const res = await fetch(API_BASE + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error("request failed with " + res.status);
  return res.json();
}

async function connect() {
  try {
    const data = await api("/api/entries");
    if (!Array.isArray(data)) throw new Error("unexpected payload");
    entries = data;
    mode = "api";
    setSource("api", "connected to api");
  } catch (err) {
    entries = loadLocal();
    mode = "local";
    setSource("local", "local mode — no api reachable");
  }
  render();
}

function setSource(state, text) {
  el.source.dataset.state = state;
  el.source.textContent = text;
}

/* ---------- rendering ---------- */

function visible() {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (filter !== "all" && entry.workshop !== filter) return false;
    if (!q) return true;
    const haystack = (entry.title + " " + (entry.tags || []).join(" ")).toLowerCase();
    return haystack.includes(q);
  });
}

function renderChips() {
  const used = ["all", ...WORKSHOPS.filter((w) => entries.some((e) => e.workshop === w))];
  el.chips.innerHTML = "";
  used.forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = name === "all" ? "all" : name.toLowerCase();
    button.setAttribute("aria-pressed", String(filter === name));
    button.addEventListener("click", () => {
      filter = name;
      render();
    });
    el.chips.appendChild(button);
  });
}

function renderStats() {
  const tags = new Set();
  entries.forEach((e) => (e.tags || []).forEach((t) => tags.add(t)));
  document.getElementById("stat-total").textContent = entries.length;
  document.getElementById("stat-workshops").textContent =
    new Set(entries.map((e) => e.workshop)).size;
  document.getElementById("stat-done").textContent =
    entries.filter((e) => e.status === "done").length;
  document.getElementById("stat-tags").textContent = tags.size;
}

function renderList() {
  const rows = visible();
  el.entries.innerHTML = "";
  el.empty.hidden = rows.length > 0;

  rows.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "entry";

    const main = document.createElement("div");
    main.className = "entry-main";

    const workshop = document.createElement("div");
    workshop.className = "entry-workshop";
    workshop.textContent = entry.workshop;

    const title = document.createElement("p");
    title.className = "entry-title";
    title.textContent = entry.title;

    main.append(workshop, title);

    if ((entry.tags || []).length) {
      const tags = document.createElement("div");
      tags.className = "entry-tags";
      entry.tags.forEach((t) => {
        const span = document.createElement("span");
        span.className = "tag";
        span.textContent = t;
        tags.appendChild(span);
      });
      main.appendChild(tags);
    }

    const status = document.createElement("span");
    status.className = "entry-status";
    status.dataset.done = String(entry.status === "done");
    status.textContent = entry.status;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.textContent = "remove";
    remove.setAttribute("aria-label", "Remove entry: " + entry.title);
    remove.addEventListener("click", () => removeEntry(entry.id));

    li.append(main, status, remove);
    el.entries.appendChild(li);
  });
}

function render() {
  renderChips();
  renderStats();
  renderList();
}

/* ---------- actions ---------- */

async function addEntry(entry) {
  if (mode === "api") {
    try {
      const saved = await api("/api/entries", {
        method: "POST",
        body: JSON.stringify(entry),
      });
      entries.unshift(saved);
    } catch (err) {
      el.note.textContent = "could not save to the api — kept locally";
      entries.unshift({ ...entry, id: "tmp-" + Date.now() });
    }
  } else {
    entries.unshift({ ...entry, id: "local-" + Date.now() });
    saveLocal();
  }
  render();
}

async function removeEntry(id) {
  entries = entries.filter((e) => e.id !== id);
  if (mode === "api") {
    try {
      await api("/api/entries/" + encodeURIComponent(id), { method: "DELETE" });
    } catch (err) {
      console.warn("could not delete on the api", err);
    }
  } else {
    saveLocal();
  }
  render();
}

el.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = document.getElementById("title").value.trim();
  if (!title) return;

  const tags = document
    .getElementById("tags")
    .value.split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  await addEntry({
    workshop: document.getElementById("workshop").value,
    title,
    tags,
    status: document.getElementById("status").value,
  });

  el.form.reset();
  el.note.textContent = "entry added";
  setTimeout(() => (el.note.textContent = ""), 2000);
});

el.search.addEventListener("input", (event) => {
  query = event.target.value;
  renderList();
});

connect();
