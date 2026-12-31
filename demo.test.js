import test from "node:test";
import assert from "node:assert/strict";
import { createDemo } from "./public/demo.js";
import { active } from "./public/calendar.js";

test("guest edits stay in one demo and reset on refresh", () => {
  const day = "2026-12-30";
  const edit = createDemo(day);
  const other = createDemo(day);
  const original = structuredClone(other());
  assert.ok(original.checks.some((c) => c.day === "2026-12-27"));
  edit({ action: "add", title: "Run", period: "daily", start: day, end: "" });
  const { id } = edit().tasks.at(-1);
  edit({ action: "check", day, id, done: true });
  assert.deepEqual(edit().checks.at(-1), { task: id, day });
  edit({ action: "end", id, end: day });
  assert.equal(edit().tasks.at(-1).end, day);
  assert.deepEqual(other(), original);
  assert.deepEqual(createDemo(day)(), original);
  edit({ action: "delete", id });
  assert.deepEqual(edit(), original);
});
test("one-off wins are logged as completed on the selected date in guest mode", () => {
  const day = "2026-12-30";
  const demo = createDemo(day);
  demo({ action: "add", title: "Returned package", period: "once", start: day, end: "" });
  const win = demo().tasks.at(-1);
  const { id } = win;
  assert.ok(active(win, day));
  assert.ok(!active(win, "2026-12-31"));
  assert.throws(() => demo({ action: "check", day, id, done: true }));
  assert.throws(() => demo({ action: "end", id, end: day }));
  demo({ action: "rename", id, title: "Returned two packages" });
  assert.equal(demo().tasks.at(-1).title, "Returned two packages");
  demo({ action: "delete", id });
  assert.ok(!demo().tasks.some((t) => t.id === id));
});
