import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { store } from "./store.js";
import { today, shift } from "./public/calendar.js";
const demo = process.argv.includes("--demo");
const password = process.env.WINS_PASSWORD;
if (!demo && (!password || password === "CHANGE_ME"))
  throw Error("Set WINS_PASSWORD before starting Wins");
const auth = Buffer.from(
  "Basic " + Buffer.from("wins:" + password).toString("base64"),
);
const db = store(demo ? ":memory:" : process.env.WINS_DB || "wins.sqlite");
if (demo) {
  const day = today();
  for (const [i, title] of [
    "Drink a glass of water",
    "Walk outside for 20 minutes",
    "Read 10 pages",
    "Stretch before bed",
    "Write a journal entry",
    "Meal prep for 3–4 days",
    "Plan next week",
    "Call family",
  ].entries()) {
    db.change({
      action: "add",
      title,
      period: i < 5 ? "daily" : "weekly",
      start: shift(day, -12),
      end: "",
    });
    if ([0, 1, 5].includes(i))
      db.change({ action: "check", id: i + 1, day, done: true });
  }
}
const files = new Map([
  ["/", "text/html"],
  ["/style.css", "text/css"],
  ["/app.js", "text/javascript"],
  ["/calendar.js", "text/javascript"],
  ["/hills.svg", "image/svg+xml"],
]);
const port = Number(process.env.PORT || 3000);
const host = demo ? "127.0.0.1" : "0.0.0.0";
createServer(async (req, res) => {
  function send(status, data = "", type = "text/plain") {
    res.writeHead(status, {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    res.end(data);
  }
  try {
    if (req.url === "/healthz") return send(200, "ok");
    if (demo) {
      if (
        !["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host)
      )
        return send(403);
    } else {
      const given = Buffer.from(req.headers.authorization || "");
      if (auth.length !== given.length || !timingSafeEqual(auth, given)) {
        res.setHeader(
          "WWW-Authenticate",
          'Basic realm="Wins", charset="UTF-8"',
        );
        return send(401);
      }
    }
    if (req.url === "/api") {
      if (req.method === "POST") {
        if (
          req.headers["content-type"] !== "application/json" ||
          req.headers["sec-fetch-site"] === "cross-site"
        )
          return send(403);
        let body = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) return send(413);
        }
        if (!db.change(JSON.parse(body))) return send(400);
      } else if (req.method !== "GET") return send(405);
      return send(200, JSON.stringify(db.state()), "application/json");
    }
    if (files.has(req.url))
      return send(
        200,
        readFileSync("public" + (req.url === "/" ? "/index.html" : req.url)),
        files.get(req.url),
      );
    send(404);
  } catch (error) {
    send(error instanceof SyntaxError ? 400 : 500);
  }
}).listen(port, host, () =>
  console.log("Wins listening on http://" + host + ":" + port),
);
