import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { store } from "./store.js";
const demo = process.argv.includes("--demo");
const password = process.env.WINS_PASSWORD;
if (!demo && (!password || password === "CHANGE_ME"))
  throw Error("Set WINS_PASSWORD before starting Wins");
const auth = Buffer.from(
  "Basic " + Buffer.from("wins:" + password).toString("base64"),
);
const db = demo ? null : store(process.env.WINS_DB || "wins.sqlite");
const page = readFileSync("public/index.html", "utf8");
const files = new Map([
  ["/demo.js", "text/javascript"],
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
    }
    const given = Buffer.from(req.headers.authorization || "");
    const signedIn =
      !demo && auth.length === given.length && timingSafeEqual(auth, given);
    if (req.url === "/") {
      const mode = signedIn ? "private" : demo ? "local" : "guest";
      return send(200, page.replace("{{mode}}", mode), "text/html");
    }
    if (req.url === "/login" || req.url === "/api") {
      if (demo) return send(404);
      if (!signedIn) {
        res.setHeader(
          "WWW-Authenticate",
          'Basic realm="Wins", charset="UTF-8"',
        );
        return send(401, "Sign-in cancelled. Go back to the demo.");
      }
      if (req.url === "/login") {
        res.setHeader("Location", "/");
        return send(303);
      }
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
        readFileSync("public" + req.url),
        files.get(req.url),
      );
    send(404);
  } catch (error) {
    send(error instanceof SyntaxError ? 400 : 500);
  }
}).listen(port, host, () =>
  console.log("Wins listening on http://" + host + ":" + port),
);
