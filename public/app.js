import { today, weekStart, shift, active } from "./calendar.js";
import { createDemo } from "./demo.js";
const $ = (s) => document.querySelector(s);
const demo =
  document.body.dataset.mode === "private" ? null : createDemo(today());
$("#demo").hidden = !demo;
$("#logout").hidden = !!demo;
const create = $("#create");
const fields = create.elements;
let selected = today(),
  tab = "daily",
  tasks = [],
  checks = new Set(),
  pending = Promise.resolve();
function element(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function button(text, fn) {
  const el = element("button", text);
  el.onclick = fn;
  return el;
}
function format(day, options) {
  return new Date(day).toLocaleDateString("en-US", {
    timeZone: "UTC",
    ...options,
  });
}
const short = (day) => format(day, { month: "short", day: "numeric" });
function switchTab(value) {
  if (value === "tasks" && tab !== "tasks") {
    fields.period.value = tab;
    fields.start.value = selected;
    fields.end.min = selected;
  }
  tab = value;
  render();
}
for (const b of document.querySelectorAll("nav button"))
  b.onclick = () => switchTab(b.dataset.tab);
$("#add").onclick = () => {
  switchTab("tasks");
  fields.title.focus();
};
$("#reset").onclick = () => {
  selected = today();
  render();
};
for (const [id, n] of [
  ["#prev", -7],
  ["#next", 7],
])
  $(id).onclick = () => {
    selected = shift(selected, n);
    render();
  };
fields.start.onchange = () => (fields.end.min = fields.start.value);
create.onsubmit = async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(create));
  if (await sync({ action: "add", ...data })) {
    fields.title.value = "";
    fields.end.value = "";
    selected = data.start;
    switchTab(data.period);
  }
};
function sync(input) {
  pending = pending.then(() => request(input));
  return pending;
}
async function privateRequest(input) {
  const response = await fetch(
    "/api",
    input
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      : {},
  );
  if (response.status === 401) location.replace("/login");
  if (!response.ok) throw Error();
  return response.json();
}
async function request(input) {
  try {
    const state = demo ? demo(input) : await privateRequest(input);
    tasks = state.tasks;
    checks = new Set(state.checks.map((c) => c.task + "/" + c.day));
    $("#error").hidden = true;
    render();
    return true;
  } catch {
    $("#error").hidden = false;
    return false;
  }
}
function manage() {
  const all = $("#all");
  all.replaceChildren();
  for (const { title, id, period, start, end } of tasks) {
    const row = element("div", "");
    const info = element("div", title);
    info.append(
      element(
        "span",
        period + " · " + start + (end ? " – " + end : " onwards"),
      ),
    );
    row.append(
      info,
      button("End date", () => {
        const input = element("input", "");
        input.type = "date";
        input.min = start;
        input.value = end;
        input.setAttribute("aria-label", "End date for " + title);
        row.replaceChildren(
          input,
          button("Save", () => {
            if (input.reportValidity())
              sync({ action: "end", id, end: input.value });
          }),
          button("Cancel", render),
        );
      }),
      button("Delete", () => {
        if (confirm("Delete “" + title + "” and all its checkmarks?"))
          sync({ action: "delete", id });
      }),
    );
    all.append(row);
  }
  if (!tasks.length) all.textContent = "No tasks yet.";
}
function render() {
  for (const b of document.querySelectorAll("nav button"))
    b.setAttribute("aria-pressed", b.dataset.tab === tab);
  $("#view").hidden = tab === "tasks";
  $("#manage").hidden = tab !== "tasks";
  if (tab === "tasks") return manage();
  const week = weekStart(selected),
    weekly = tab === "weekly",
    day = weekly ? week : selected;
  const current = day === (weekly ? weekStart(today()) : today());
  const dates = $("#dates");
  dates.replaceChildren();
  for (let i = 0; i < 7; i++) {
    const date = shift(week, i);
    const b = button(format(date, { weekday: "short" }), () => {
      selected = date;
      switchTab("daily");
    });
    b.append(element("b", Number(date.slice(-2))));
    b.setAttribute("aria-pressed", !weekly && date === selected);
    if (date === today()) b.classList.add("today");
    dates.append(b);
  }
  $("#period").textContent =
    (weekly ? "Weekly wins" : "Daily wins") + "  ·  " + day.slice(0, 4);
  $("#heading").textContent = weekly
    ? short(day) + " – " + short(shift(day, 6))
    : format(day, { weekday: "long", month: "short", day: "numeric" });
  $("#label").textContent = weekly ? "Once this week" : "Daily checklist";
  $("#reset").hidden = current;
  $("#reset").textContent = weekly ? "This week" : "Today";
  const list = $("#list");
  list.replaceChildren();
  let total = 0,
    count = 0;
  for (const task of tasks.filter((t) => t.period === tab && active(t, day))) {
    total++;
    const id = task.id,
      done = checks.has(id + "/" + day);
    if (done) count++;
    const row = button(task.title, async () => {
      await sync({ action: "check", day, id, done: !done });
      document.getElementById("task" + id)?.focus({ preventScroll: true });
    });
    row.id = "task" + id;
    row.setAttribute("aria-pressed", done);
    row.replaceChildren(
      element("i", done ? "✓" : ""),
      element("div", task.title),
    );
    list.append(row);
  }
  if (!total) list.append(element("p", "No " + tab + " tasks scheduled."));
  $("progress").value = total ? count / total : 0;
  $("#score").textContent =
    count +
    " of " +
    total +
    " complete" +
    (total && count === total ? " · All done!" : "");
}
window.onfocus = () => {
  if (tab !== "tasks") sync();
};
sync();
