import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { store } from "./store.js";
import { active } from "./public/calendar.js";

const task = {
  action: "add",
  title: "Read",
  period: "daily",
  start: "2026-12-31",
  end: "2027-01-05",
};
const mark = (day) => ({ action: "check", id: 1, day, done: true });

test("day boundaries and date validation", () => {
  const db = store(":memory:");
  assert.ok(!db.change({ ...task, end: "2026-02-29" }));
  assert.ok(!db.change({ ...task, end: "2026-12-30" }));
  assert.ok(db.change(task));
  assert.ok(!db.change(mark("2026-12-30")));
  assert.ok(db.change(mark(task.start)));
  assert.ok(db.change(mark(task.end)));
  assert.ok(!db.change(mark("2027-01-06")));
  assert.equal(db.state().checks.length, 2);
  assert.ok(db.change({ action: "end", id: 1, end: "" }));
  assert.ok(db.change(mark("2027-01-06")));
  db.change({ action: "delete", id: 1 });
  assert.equal(db.state().checks.length, 0);
  db.close();
});
test("weekly checks include partial weeks and reset Sunday across years", () => {
  const db = store(":memory:");
  db.change({ ...task, period: "weekly" });
  assert.ok(db.change(mark(task.start)));
  assert.ok(db.change(mark("2027-01-02"))); // Saturday
  assert.equal(db.state().checks.length, 1);
  assert.ok(db.change(mark("2027-01-03"))); // Sunday
  assert.equal(db.state().checks.length, 2);
  assert.ok(db.change(mark(task.end)));
  assert.deepEqual(
    db
      .state()
      .checks.map((c) => c.day)
      .sort(),
    ["2026-12-27", "2027-01-03"],
  );
  assert.ok(!db.change(mark("2027-01-10")));
  db.change({ ...mark("2027-01-01"), done: false });
  assert.equal(db.state().checks.length, 1);
  db.close();
});
test("restore a snapshot taken while the database is open", (t) => {
  const dir = mkdtempSync(tmpdir() + "/wins-test-");
  t.after(() => rmSync(dir, { recursive: true }));
  const path = dir + "/db.sqlite";
  const db = store(path);
  db.change(task);
  db.change(mark(task.start));
  db.change({ ...task, period: "once", title: "Finished a project", end: "" });
  const snapshot = execFileSync(
    process.execPath,
    ["--no-warnings", "backup.js"],
    { env: { ...process.env, WINS_DB: path } },
  );
  writeFileSync(dir + "/restore.sqlite", snapshot);
  const restored = store(dir + "/restore.sqlite");
  assert.deepEqual(restored.state(), db.state());
  restored.close();
  db.close();
});
test("one-off wins log completed achievements for one date", () => {
  const db = store(":memory:");
  const once = { ...task, period: "once", end: "" };
  assert.ok(!db.change({ ...once, end: task.end }));
  assert.ok(db.change(once));
  assert.ok(active(db.state().tasks[0], once.start));
  assert.ok(!active(db.state().tasks[0], "2026-12-30"));
  assert.ok(!active(db.state().tasks[0], "2027-01-01"));
  assert.ok(!db.change(mark(once.start)));
  assert.ok(!db.change({ ...mark(once.start), done: false }));
  assert.ok(!db.change({ action: "end", id: 1, end: task.end }));
  assert.ok(!db.change({ action: "rename", id: 1, title: " " }));
  assert.ok(!db.change({ action: "rename", id: 1, title: "x".repeat(141) }));
  assert.ok(db.change({ action: "rename", id: 1, title: " Finished reading " }));
  assert.equal(db.state().tasks[0].title, "Finished reading");
  assert.equal(db.state().checks.length, 0);
  assert.ok(db.change(task));
  assert.ok(!db.change({ action: "rename", id: 2, title: "New recurring task" }));
  assert.ok(db.change({ action: "delete", id: 1 }));
  assert.equal(db.state().tasks.length, 1);
  db.close();
});
