import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { store } from "./store.js";
const demo = process.argv.includes("--demo");
const password = process.env.WINS_PASSWORD;
if (!demo && (!password || password === "CHANGE_ME"))
  throw Error("Set WINS_PASSWORD before starting Wins");
const lifetime = 30 * 24 * 60 * 60;
const cookieName = "__Host-wins";
const sessionCookie = new RegExp(
  `(?:^|;\\s*)${cookieName}=([\\w-]{43})(?:;|$)`,
);
const cookieOptions = "Path=/; Secure; HttpOnly; SameSite=Lax";
function digest(value) {
  return createHash("sha256").update(value).digest();
}
const credentials = demo ? null : digest("wins:" + password);
function validCredentials(value) {
  return timingSafeEqual(credentials, digest(value));
}
// Rotate the session lookup key whenever WINS_PASSWORD changes.
function sessionId(token) {
  return createHmac("sha256", password).update(token).digest("hex");
}
function allowedForm(headers) {
  const site = headers["sec-fetch-site"];
  const origin = headers.origin;
  return (
    headers["content-type"]?.split(";")[0].trim().toLowerCase() ===
      "application/x-www-form-urlencoded" &&
    (!site || site === "same-origin") &&
    (!origin ||
      origin === "https://" + headers.host ||
      origin === "http://" + headers.host)
  );
}
async function readBody(req) {
  let body = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) return null;
  }
  return body;
}
const db = demo ? null : store(process.env.WINS_DB || "wins.sqlite");
const page = readFileSync("public/index.html", "utf8");
const login = readFileSync("public/login.html", "utf8");
const files = new Map([
  ["/demo.js", "text/javascript"],
  ["/style.css", "text/css"],
  ["/app.js", "text/javascript"],
  ["/calendar.js", "text/javascript"],
  ["/hills.svg", "image/svg+xml"],
  ["/icon.svg", "image/svg+xml"],
  ["/apple-touch-icon.png", "image/png"],
  ["/icon-192.png", "image/png"],
  ["/icon-512.png", "image/png"],
  ["/manifest.webmanifest", "application/manifest+json"],
]);
const port = Number(process.env.PORT || 3000);
const host = demo ? "127.0.0.1" : "0.0.0.0";
const server = createServer(async (req, res) => {
  function home() {
    res.setHeader("Location", "/");
    return send(303);
  }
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
    const token = req.headers.cookie?.match(sessionCookie)?.[1];
    const session = !demo && token && sessionId(token);
    if (req.url === "/login" || req.url === "/logout") {
      if (demo) return send(404);
      if (req.method === "POST" && !allowedForm(req.headers)) return send(403);
      if (req.url === "/logout") {
        if (req.method !== "POST") return send(405);
        if (session) db.deleteSession(session);
        res.setHeader(
          "Set-Cookie",
          `${cookieName}=; Max-Age=0; ${cookieOptions}`,
        );
        return home();
      }
      if (req.method === "GET") {
        if (session && db.hasSession(session)) return home();
        return send(200, login.replace("{{error}}", ""), "text/html");
      }
      if (req.method !== "POST") return send(405);
      const body = await readBody(req);
      if (body === null) return send(413);
      const form = new URLSearchParams(body);
      if (
        form.get("username") !== "wins" ||
        !validCredentials("wins:" + (form.get("password") ?? ""))
      )
        return send(
          401,
          login.replace("{{error}}", "Incorrect username or password."),
          "text/html",
        );
      const next = randomBytes(32).toString("base64url");
      db.saveSession(sessionId(next), Date.now() + lifetime * 1000);
      if (session) db.deleteSession(session);
      res.setHeader(
        "Set-Cookie",
        `${cookieName}=${next}; Max-Age=${lifetime}; ${cookieOptions}`,
      );
      return home();
    }
    if (req.url === "/" || req.url === "/api") {
      // Keep explicit Basic credentials working for existing HTTP clients.
      const basic = req.headers.authorization?.match(/^Basic (.+)$/i);
      const signedIn =
        !demo &&
        ((session && db.hasSession(session)) ||
          (basic && validCredentials(Buffer.from(basic[1], "base64"))));
      if (req.url === "/") {
        const mode = signedIn ? "private" : demo ? "local" : "guest";
        return send(200, page.replace("{{mode}}", mode), "text/html");
      }
      if (demo) return send(404);
      if (!signedIn) return send(401);
      if (req.method === "POST") {
        if (
          req.headers["content-type"] !== "application/json" ||
          req.headers["sec-fetch-site"] === "cross-site"
        )
          return send(403);
        const body = await readBody(req);
        if (body === null) return send(413);
        if (!db.change(JSON.parse(body))) return send(400);
      } else if (req.method !== "GET") return send(405);
      return send(200, JSON.stringify(db.state()), "application/json");
    }
    if (files.has(req.url))
      return send(200, readFileSync("public" + req.url), files.get(req.url));
    send(404);
  } catch (error) {
    send(error instanceof SyntaxError ? 400 : 500);
  }
});
server.listen(port, host, () =>
  console.log("Wins listening on http://" + host + ":" + server.address().port),
);
