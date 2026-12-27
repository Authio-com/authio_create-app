// Scaffold one starter, install and build it, then sign in to it the way a
// person would, against a stand-in for Authio.
//
//   pnpm build && node scripts/smoke.mjs <framework>
//
// Everything runs on localhost. CHROME_PATH points at Chrome for the
// browser-only starters.
import { execFileSync, spawn } from "node:child_process";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const PROJECT = "proj_smoke";
const USER = { id: "user_smoke", email: "ada@example.com", email_verified: true, name: "Ada" };
const PROD_ISSUER = "https://identity.authio.com";

const pnpm = (...args) => ["pnpm", args];
const STARTERS = {
  nextjs: { port: 3000, install: [pnpm("install"), pnpm("build")], start: pnpm("start"), start_path: "/api/auth/sign-in", home: "/dashboard", issuer: PROD_ISSUER },
  remix: { port: 3000, install: [pnpm("install"), pnpm("typecheck"), pnpm("build")], start: pnpm("start"), start_path: "/auth/sign-in", home: "/dashboard" },
  sveltekit: { port: 5173, install: [pnpm("install"), pnpm("check"), pnpm("build")], start: pnpm("dev"), start_path: "/api/auth/sign-in", home: "/dashboard" },
  laravel: { port: 8000, install: [["composer", ["install", "--no-interaction", "--no-progress"]], ["php", ["artisan", "key:generate"]]], start: ["php", ["artisan", "serve", "--port=8000"]], start_path: "/auth/start", home: "/dashboard" },
  rails: { port: 3000, install: [["bundle", ["install", "--quiet"]]], start: ["bin/rails", ["server", "-p", "3000"]], start_path: "/auth/start", home: "/dashboard" },
  express: { port: 4000, install: [pnpm("install"), pnpm("build")], start: pnpm("start"), api: true },
  hono: { port: 4000, install: [pnpm("install"), pnpm("build")], start: pnpm("start"), api: true },
  "react-vite": { port: 5173, install: [pnpm("install"), pnpm("build")], start: pnpm("dev"), browser: true },
  "vue-vite": { port: 5173, install: [pnpm("install"), pnpm("build")], start: pnpm("dev"), browser: true },
  skip: { install: [pnpm("install")] },
};

const framework = process.argv[2];
const starter = STARTERS[framework];
if (!starter) throw new Error(`usage: smoke.mjs <${Object.keys(STARTERS).join("|")}>`);

// ---------------------------------------------------------------- Authio

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "smoke", alg: "EdDSA", use: "sig" };
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
let base;

function mintToken(claims = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "EdDSA", kid: "smoke", typ: "JWT" })}.${b64({
    iss: starter.issuer ?? base, aud: "authio", sub: USER.id, sid: "sess_smoke",
    project_id: PROJECT, iat: now, exp: now + 900, ...claims,
  })}`;
  return `${body}.${sign(null, Buffer.from(body), privateKey).toString("base64url")}`;
}

const codes = new Map();
const signOuts = [];
const problems = [];

// Accepts exactly what auth-core accepts and reports anything else.
const authio = createServer(async (req, res) => {
  const url = new URL(req.url, base);
  const cors = {
    "access-control-allow-origin": req.headers.origin ?? "*",
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "Authorization, Content-Type, X-Authio-Project, X-Authio-Sdk",
    "access-control-allow-methods": "GET, POST, OPTIONS",
  };
  const json = (status, body) => {
    res.writeHead(status, { "content-type": "application/json", ...cors });
    res.end(JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};

  switch (`${req.method} ${url.pathname}`) {
    case "GET /v1/auth/.well-known/jwks.json":
      return json(200, { keys: [jwk] });
    case "GET /": {
      // The hosted page: the person signs in and is sent back with a code.
      const p = url.searchParams;
      if (p.get("project_id") !== PROJECT) problems.push(`sign-in page: project_id=${p.get("project_id")}`);
      const back = new URL(p.get("redirect_uri"));
      const code = randomUUID();
      codes.set(code, { redirect: back.toString(), nonce: p.get("client_state_nonce") });
      back.searchParams.set("code", code);
      back.searchParams.set("client_state_nonce", p.get("client_state_nonce"));
      if (p.get("next")) back.searchParams.set("next", p.get("next"));
      return res.writeHead(302, { location: back.toString() }).end();
    }
    case "POST /v1/auth/session-handoff/exchange": {
      const held = codes.get(body.code);
      codes.delete(body.code);
      if (!held?.nonce || held.nonce !== body.client_state_nonce || held.redirect !== body.redirect_uri) {
        return json(400, { code: "invalid_handoff" });
      }
      return json(200, { access_token: mintToken(), refresh_token: "rt_smoke", session_id: "sess_smoke", user: USER, memberships: [] });
    }
    case "POST /v1/auth/sign-out":
      signOuts.push(req.headers.authorization);
      return json(200, {});
    case "POST /v1/auth/refresh":
      return json(401, { code: "no_session" });
    case "POST /v1/auth/lobby-context":
      return json(503, { code: "unavailable" }); // use the plain query string
    default:
      problems.push(`unexpected call: ${req.method} ${url.pathname}`);
      return json(404, { code: "not_found" });
  }
});
authio.listen(0, "127.0.0.1");
await once(authio, "listening");
base = `http://127.0.0.1:${authio.address().port}`;

// -------------------------------------------------------------- scaffold

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const work = mkdtempSync(join(tmpdir(), "authio-smoke-"));
execFileSync("node", [join(root, "bin/create-authio-app.js"), "app", "--framework", framework, "--project-id", PROJECT, "--yes"], { cwd: work, stdio: "inherit" });
const cwd = join(work, "app");
const envPath = join(cwd, ".env");
writeFileSync(envPath, readFileSync(envPath, "utf8")
  .replaceAll("https://identity.authio.com", base)
  .replaceAll("https://lobby.authio.com", base));

// The starter must work from its own .env, not from what CI happens to set.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/AUTHIO|^PORT$|RAILS_ENV/.test(k)));
env.NEXT_TELEMETRY_DISABLED = "1";
for (const [cmd, args] of starter.install) {
  console.log(`$ ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { cwd, env, stdio: "inherit" });
}
if (!starter.start) {
  console.log("ok: installs");
  process.exit(0);
}

// ------------------------------------------------------------------- run

const app = `http://localhost:${starter.port}`;
const [cmd, args] = starter.start;
// `pnpm start` is what a host runs, and hosts pass settings in the environment.
if (args[0] === "start") {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const [, key, value] = /^(\w+)=(.*)$/.exec(line) ?? [];
    if (key) env[key] = value;
  }
}
// NODE_ENV=production cookies are Secure, which the client below ignores.
const child = spawn(cmd, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
let output = "";
for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (output += d));
const stop = () => { try { process.kill(-child.pid, "SIGTERM"); } catch { /* already gone */ } };

try {
  await waitFor(app);
  if (starter.api) await checkApi();
  else if (starter.browser) await checkBrowser();
  else await checkServer();
  assert.deepEqual(problems, []);
  console.log(`ok: ${framework}`);
} catch (err) {
  console.error(output.slice(-6000));
  console.error(problems);
  stop();
  throw err;
}
stop();
process.exit(0);

async function waitFor(url) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error("the app stopped while starting");
    try { await fetch(url, { redirect: "manual" }); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error("the app did not start");
}

/** A browser reduced to redirects and cookies. */
function browser() {
  const jar = new Map();
  return {
    jar,
    async go(path, init = {}, { stopAt } = {}) {
      let url = new URL(path, app);
      for (let hop = 0; hop < 12; hop++) {
        const headers = { ...init.headers };
        if (url.origin === app) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
        const res = await fetch(url, { ...init, headers, redirect: "manual" });
        if (url.origin === app) {
          for (const line of res.headers.getSetCookie()) {
            const [, name, value] = /^([^=]+)=([^;]*)/.exec(line);
            const gone = value === "" || /max-age=0|expires=thu, 0?1[ -]jan[ -]1970/i.test(line);
            gone ? jar.delete(name) : jar.set(name, value);
          }
        }
        const location = res.headers.get("location");
        if (!location) return { url, status: res.status, text: await res.text() };
        url = new URL(location, url);
        if (stopAt?.(url)) return { url, status: res.status, text: "" };
        init = {};
      }
      throw new Error("too many redirects");
    },
  };
}

async function checkServer() {
  const start = `${starter.start_path}?next=${encodeURIComponent(starter.home)}`;

  // Signed out, the dashboard is not served, whatever is in the cookie.
  for (const cookies of [[], [["authio_session", "junk"]]]) {
    const b = browser();
    cookies.forEach(([k, v]) => b.jar.set(k, v));
    const page = await b.go("/dashboard");
    assert.ok(!page.text.includes(USER.id) && page.url.pathname !== "/dashboard", `dashboard open to ${JSON.stringify(cookies)}`);
  }

  const b = browser();
  const page = await b.go(start);
  assert.equal(page.url.pathname, starter.home);
  assert.equal(page.status, 200);
  assert.ok(page.text.includes(USER.id), "dashboard does not show the signed-in user");

  // Someone else's finished sign-in must not work in this browser.
  const attacker = await browser().go(start, {}, { stopAt: (u) => u.origin === app && u.searchParams.has("code") });
  const victim = browser();
  await victim.go(start, {}, { stopAt: (u) => u.origin === base });
  const forced = await victim.go(attacker.url);
  assert.ok(!forced.text.includes(USER.id), "accepted a sign-in from another browser");
  assert.ok(!(await victim.go("/dashboard")).text.includes(USER.id));

  // An outside address in ?next= is ignored.
  const elsewhere = await browser().go(`${starter.start_path}?next=${encodeURIComponent("//evil.example")}`, {}, { stopAt: (u) => u.hostname === "evil.example" });
  assert.equal(elsewhere.url.origin, app);
}

async function checkApi() {
  const get = async (path, token) => {
    const res = await fetch(app + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    return { status: res.status, body: await res.json() };
  };
  assert.equal((await get("/me")).status, 401);
  assert.equal((await get("/me", "junk")).status, 401);
  assert.equal((await get("/me", mintToken({ project_id: "proj_other" }))).status, 401, "accepted another project's token");
  assert.equal((await get("/me", mintToken({ exp: 1 }))).status, 401);
  const me = await get("/me", mintToken());
  assert.equal(me.status, 200);
  assert.equal(me.body.userId, USER.id);
}

async function checkBrowser() {
  const { launch } = await import("puppeteer-core");
  const chrome = await launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  try {
    const page = await chrome.newPage();
    page.setDefaultTimeout(20_000);
    page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
    const text = (t) => page.waitForFunction((s) => document.body.innerText.includes(s), {}, t);

    await page.goto(`${app}/dashboard`);
    await page.waitForFunction(() => location.pathname === "/sign-in");
    const button = await page.waitForSelector("main button, form button, button");
    await button.click();
    await text(`Signed in as ${USER.email}`);
    assert.equal(new URL(page.url()).pathname, "/dashboard");
    assert.ok(!page.url().includes("code="));

    // Someone else's finished sign-in must not work in this browser.
    const other = await fetch(`${base}/?project_id=${PROJECT}&redirect_uri=${encodeURIComponent(`${app}/auth/callback`)}&client_state_nonce=theirs`, { redirect: "manual" });
    await page.goto(other.headers.get("location"));
    await text("didn't start in this browser");
  } finally {
    await chrome.close();
  }
}
