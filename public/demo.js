import { active, shift, weekStart } from "./calendar.js";

export function createDemo(day) {
  const tasks = [
    "Drink a glass of water",
    "Walk outside for 20 minutes",
    "Read 10 pages",
    "Stretch before bed",
    "Write a journal entry",
    "Meal prep for 3–4 days",
    "Plan next week",
    "Call family",
  ].map((title, i) => ({
    id: i + 1,
    title,
    period: i < 5 ? "daily" : "weekly",
    start: shift(day, -12),
    end: "",
  }));
  tasks.push(
    { id: 9, title: "Picked up a package", period: "once", start: day, end: "" },
    { id: 10, title: "Scheduled an oil change", period: "once", start: day, end: "" },
  );
  let nextId = tasks.length + 1;
  const state = {
    tasks,
    checks: [
      { task: 1, day },
      { task: 2, day },
      { task: 6, day: weekStart(day) },
    ],
  };

  return function update(input) {
    if (!input) return state;
    const { action, id, title, start, end, period, day, done } = input;
    if (action === "add") {
      if (!title.trim() || (period === "once" && end !== ""))
        throw Error("Invalid task");
      state.tasks.push({
        id: nextId++,
        title: title.trim(),
        start,
        end,
        period,
      });
    } else if (action === "delete") {
      state.tasks = state.tasks.filter((t) => t.id !== id);
      state.checks = state.checks.filter((c) => c.task !== id);
    } else if (action === "rename") {
      const task = state.tasks.find((t) => t.id === id);
      if (!task || task.period !== "once" || typeof title !== "string" ||
          !title.trim() || title.length > 140) throw Error("Invalid win title");
      task.title = title.trim();
    } else if (action === "end") {
      const task = state.tasks.find((t) => t.id === id);
      if (!task || task.period === "once") throw Error("Invalid end date");
      task.end = end;
    } else if (action === "check") {
      const task = state.tasks.find((t) => t.id === id);
      if (!task || task.period === "once" || !active(task, day)) throw Error("Invalid check date");
      const checkDay = task.period === "weekly" ? weekStart(day) : day;
      state.checks = state.checks.filter((c) => c.task !== id || c.day !== checkDay);
      if (done) state.checks.push({ task: id, day: checkDay });
    }
    return state;
  };
}
