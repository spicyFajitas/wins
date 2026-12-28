import { shift, weekStart } from "./calendar.js";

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
      if (!title.trim()) throw Error("Empty task");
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
    } else if (action === "end") {
      state.tasks.find((t) => t.id === id).end = end;
    } else if (action === "check") {
      state.checks = state.checks.filter((c) => c.task !== id || c.day !== day);
      if (done) state.checks.push({ task: id, day });
    }
    return state;
  };
}
