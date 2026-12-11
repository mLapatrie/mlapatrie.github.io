"use strict";

const $ = id => document.getElementById(id);

const create = (tag, cls, txt) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt !== undefined) n.textContent = txt;
  return n;
};

const add = (parent, tag, cls, txt) => {
  const n = create(tag, cls, txt);
  parent.append(n);
  return n;
};

// One file per project: /projects/<id>.public.dashboard.json
// (a static site cannot list a directory, so the ids are listed here).
const PROJECT_IDS = ["aefp", "mea", "mend", "nnprobe", "thermal", "tms"];

// The figure paths inside the dashboard files point into each project's own
// repository; these are the illustrations hosted on this site.
const ILLUSTRATIONS = {
  aefp: "/assets/meg.svg",
  mea: "/assets/mea.svg",
  nnprobe: "/assets/implant.svg",
  thermal: "/assets/thermal.svg",
  tms: "/assets/tms.svg"
};

const entries = new Map();
let projects = [];
const selected = new Set();

function toggle(entry, open) {
  entry.body.hidden = !open;
  entry.head.setAttribute("aria-expanded", String(open));
  entry.disclosure.textContent = open ? "▾" : "▸";

  if (open) selected.add(entry.data.id);
  else selected.delete(entry.data.id);
}

function card(data) {
  const art = create("article", "project");
  const head = add(art, "button", "project-head");
  head.type = "button";

  const disclosure = add(head, "span", "disclosure");
  disclosure.setAttribute("aria-hidden", "true");
  add(head, "span", "project-title", data.title);

  const meta = add(head, "span", "project-meta");
  add(meta, "span", "", data.category + " |");
  add(
    meta,
    "span",
    "status" + (data.status === "Active" ? " in-development" : ""),
    data.status
  );

  const body = add(art, "div", "project-body");
  body.id = "body-" + data.id;
  head.setAttribute("aria-controls", body.id);

  const overview = add(body, "section", "overview");
  add(overview, "p", "", data.summary);

  const progress = add(overview, "div", "progress-line");
  const done = data.milestones.filter(m => m.done).length,
    total = data.milestones.length;

  add(progress, "span", "label", "Milestones");

  const track = add(progress, "div", "progress-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", data.title + " public milestones");
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(total));
  track.setAttribute("aria-valuenow", String(done));

  add(track, "div", "progress-fill").style.width =
    (total ? 100 * done / total : 0) + "%";
  add(progress, "strong", "", done + "/" + total);

  add(overview, "span", "meta", "Activity: " + formatDate(data.updated));

  if (data.links.length) {
    const links = add(overview, "div", "project-links");

    for (const link of data.links) {
      const a = add(links, "a", "", link.label);
      a.href = link.url;
    }
  } else add(overview, "span", "meta", "Public materials forthcoming");

  const work = add(body, "section", "work");
  const next = add(work, "div", "next");
  add(next, "span", "label", "Research direction");
  add(next, "p", "", data.next);

  add(work, "span", "label", "Public milestones");
  const milestones = add(work, "ul", "milestones");

  for (const m of data.milestones) {
    const li = add(milestones, "li", m.done ? "done" : "");
    const mark = add(li, "span", "mark", m.done ? "✓" : "○");
    mark.setAttribute("aria-label", m.done ? "Completed" : "Pending");
    add(li, "span", "", m.title);
  }

  const result = add(body, "section", "result");
  add(result, "div", "figure-title", "Latest shared result");

  if (data.figure) {
    const img = add(result, "img", "concept");
    img.src = data.figure;
    img.alt = data.caption;
    img.loading = "lazy";
    img.width = 360;
    img.height = 150;

    add(result, "p", "figure-caption", data.caption);
  }
  add(result, "p", "", data.result);

  const entry = { data, art, head, body, disclosure };
  toggle(entry, true);

  head.addEventListener("click", () => {
    toggle(entry, body.hidden);
    updateCollapseLabel();
  });

  return entry;
}

function formatDate(value) {
  const d = new Date(
    value.length === 7 ? value + "-01T12:00:00Z" : value + "T12:00:00Z"
  );

  return new Intl.DateTimeFormat("en-CA", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(d);
}

function options(id, values) {
  const sel = $(id);

  for (const value of [...new Set(values)].sort()) {
    const o = add(sel, "option", "", value);
    o.value = value;
  }
}

function visible() {
  return [...entries.values()].filter(e => !e.art.hidden);
}

function updateCollapseLabel() {
  const v = visible();
  $("collapse").textContent = v.some(e => !e.body.hidden)
    ? "Collapse all"
    : "Expand all";
  $("collapse").disabled = !v.length;
}

function render() {
  const q = $("search").value.trim().toLowerCase(),
    cat = $("category").value,
    st = $("status").value;

  const sorted = [...projects].sort((a, b) =>
    $("sort").value === "name"
      ? a.title.localeCompare(b.title)
      : b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title)
  );

  const list = $("projects");

  for (const p of sorted) {
    const entry = entries.get(p.id);
    let match =
      (!cat || p.category === cat) &&
      (!st || p.status === st) &&
      JSON.stringify(p).toLowerCase().includes(q);

    entry.art.hidden = !match;
    list.append(entry.art);
  }

  const n = visible().length;
  $("message").textContent =
    n === 0 ? "No matching projects." : n + " of " + projects.length + " projects shown.";
  updateCollapseLabel();
}

function normalize(id, raw) {
  const links = (raw.links || []).map(link =>
    Array.isArray(link)
      ? { label: link[0].charAt(0).toUpperCase() + link[0].slice(1), url: link[1] }
      : link
  );

  return {
    id,
    title: raw.title,
    category: raw.category,
    status: raw.status,
    updated: raw.updated,
    summary: raw.summary,
    next: raw.next_step,
    result: raw.latest_result,
    milestones: raw.milestones || [],
    links,
    figure: ILLUSTRATIONS[id],
    caption: "Conceptual illustration."
  };
}

async function loadProject(id) {
  const response = await fetch("/projects/" + id + ".public.dashboard.json");
  if (!response.ok) throw new Error("Could not load " + id + ".");
  return normalize(id, await response.json());
}

async function init() {
  try {
    const results = await Promise.allSettled(PROJECT_IDS.map(loadProject));
    projects = results.filter(r => r.status === "fulfilled").map(r => r.value);
    if (!projects.length) throw new Error("Could not load project data.");
    $("projects").replaceChildren();

    options("category", projects.map(p => p.category));
    options("status", projects.map(p => p.status));

    for (const [label, value] of [
      ["Tracked projects", projects.length],
      ["Active", projects.filter(p => p.status === "Active").length],
      ["Paused", projects.filter(p => p.status === "Paused").length]
    ]) {
      const el = add($("metrics"), "div", "metric");
      add(el, "span", "", label);
      add(el, "b", "", String(value));
    }

    for (const p of projects) entries.set(p.id, card(p));

    for (const id of ["search", "category", "status", "sort"])
      $(id).addEventListener("input", render);

    $("collapse").addEventListener("click", () => {
      const v = visible(),
        open = !v.some(e => !e.body.hidden);

      for (const e of v) toggle(e, open);
      updateCollapseLabel();
    });

    render();
  } catch (error) {
    $("projects").replaceChildren(
      create("p", "empty", "Project data could not be loaded. Please try reloading the page.")
    );
    $("message").textContent = "";
  }
}

init();
