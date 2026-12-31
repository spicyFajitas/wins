import { DatabaseSync } from "node:sqlite";
import { active, weekStart, shift } from "./public/calendar.js";
function date(s) {
  return (
    typeof s === "string" &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    shift(s, 0) === s
  );
}
export function store(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,period TEXT,start TEXT,end TEXT); CREATE TABLE IF NOT EXISTS checks(task INTEGER REFERENCES tasks(id) ON DELETE CASCADE, day TEXT, PRIMARY KEY(task,day))",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, expires INTEGER NOT NULL)",
  );
  function saveSession(id, expires) {
    db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
    db.prepare("INSERT INTO sessions VALUES(?,?)").run(id, expires);
  }
  function hasSession(id) {
    return !!db
      .prepare("SELECT 1 FROM sessions WHERE id=? AND expires > ?")
      .get(id, Date.now());
  }
  function deleteSession(id) {
    db.prepare("DELETE FROM sessions WHERE id=?").run(id);
  }
  function change(input) {
    const { action, title, period, start, end, id, day, done } = input ?? {};
    if (
      action === "add" &&
      typeof title === "string" &&
      title.trim() &&
      title.length <= 140 &&
      ["daily", "weekly", "once"].includes(period) &&
      date(start) &&
      (end === "" || (period !== "once" && date(end) && end >= start))
    ) {
      db.prepare(
        "INSERT INTO tasks(title,period,start,end) VALUES(?,?,?,?)",
      ).run(title.trim(), period, start, end);
      return true;
    }
    if (!Number.isSafeInteger(id)) return false;
    const task = db.prepare("SELECT * FROM tasks WHERE id=?").get(id);
    if (!task) return false;
    if (action === "delete") db.prepare("DELETE FROM tasks WHERE id=?").run(id);
    else if (
      action === "rename" &&
      task.period === "once" &&
      typeof title === "string" &&
      title.trim() &&
      title.length <= 140
    )
      db.prepare("UPDATE tasks SET title=? WHERE id=?").run(title.trim(), id);
    else if (
      action === "end" &&
      task.period !== "once" &&
      (end === "" || (date(end) && end >= task.start))
    )
      db.prepare("UPDATE tasks SET end=? WHERE id=?").run(end, id);
    else if (
      action === "check" &&
      task.period !== "once" &&
      typeof done === "boolean" &&
      date(day) &&
      active(task, day)
    ) {
      db.prepare(
        done
          ? "INSERT OR IGNORE INTO checks VALUES(?,?)"
          : "DELETE FROM checks WHERE task=? AND day=?",
      ).run(id, task.period === "weekly" ? weekStart(day) : day);
    } else return false;
    return true;
  }
  function state() {
    return {
      tasks: db.prepare("SELECT * FROM tasks ORDER BY id").all(),
      checks: db.prepare("SELECT * FROM checks").all(),
    };
  }
  return {
    change,
    state,
    saveSession,
    hasSession,
    deleteSession,
    close: () => db.close(),
  };
}
