import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, unlinkSync, rmdirSync, createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
const dir = mkdtempSync("/tmp/wins-");
const target = dir + "/snapshot.sqlite";
const db = new DatabaseSync(process.env.WINS_DB || "wins.sqlite", {
  readOnly: true,
});
try {
  db.prepare("VACUUM INTO ?").run(target);
  await pipeline(createReadStream(target), process.stdout);
} finally {
  db.close();
  unlinkSync(target);
  rmdirSync(dir);
}
