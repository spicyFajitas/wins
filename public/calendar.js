export const iso = (d) => d.toISOString().slice(0, 10);
export const today = () => {
  const d = new Date();
  return iso(new Date(d.getTime() - d.getTimezoneOffset() * 60000));
};
export const shift = (date, n) =>
  iso(new Date(Date.parse(date) + 86400000 * n));
export const weekStart = (date) => shift(date, -new Date(date).getUTCDay());
export function active(task, date) {
  if (task.period === "once") return date === task.start;
  const first = task.period === "weekly" ? weekStart(date) : date;
  const last = task.period === "weekly" ? shift(first, 6) : date;
  return task.start <= last && (!task.end || task.end >= first);
}
