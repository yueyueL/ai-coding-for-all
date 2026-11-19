---
title: Build a tiny JSON API without a framework
sidebar_position: 3
description: "Build a small same-origin web server using only Node's built-in modules: a page, GET and POST endpoints, validation, honest errors, bounded input, and data in a file you can inspect."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides]
---

> **Status: experimental.** The server, requests, persistence, and failure
> cases pass the maintainer harness. Cross-platform device walkthroughs remain
> pending. If a step's output differs,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a working web and [API](start-here/glossary.md#api-application-programming-interface) server you typed yourself — GET and POST
data operations, a deliberate missing-page error, bounded request bodies, honest
storage errors, and file persistence — plus proof from hostile requests
that it survives bad input · **Time:** 45–60
minutes · **Device:** computer with [Node.js](help/common-setup-problems.md#node-and-npm)
· **Cost:** free · **Account:** none — everything runs on your machine

Every "backend [framework](start-here/glossary.md#framework)" tutorial starts by installing things. This
one installs nothing: Node's built-in `http` module is enough to build
a real API, and the small server below lets you understand *every*
moving part — which is the point, because
[the handbook chapter](handbook/understand/where-data-lives.md) told
you what [servers](start-here/glossary.md#server) must do, and now you watch yourself do it.

GET, POST, and missing paths are different doors into the same file.
A bad body never reaches the disk.

```mermaid
flowchart TD
accTitle: One file behind three request doors
accDescr: Every request hits the same Node server. GET reads the JSON file. POST validates the body first and only then writes the file. Any other path returns a missing-page error. Invalid or oversized input is rejected before storage.
    A[HTTP request] --> B{Path and method}
    B -->|GET /api/sessions| C[Read the JSON file]
    B -->|POST /api/sessions| D{Body valid and bounded?}
    D -->|no| E[Honest error, no write]
    D -->|yes| F[Write the JSON file]
    B -->|anything else| G[Missing-page error]
```

## 1. Create the server

Create a folder `tiny-api`, and inside it `tiny-api.js`:

```js
// Tiny JSON API — Node.js built-ins only. Run: node tiny-api.js
const http = require("node:http");
const fs = require("node:fs");

const DATA_FILE = "sessions.json";
const PAGE_FILE = "connected.html";
const MAX_BODY_BYTES = 10_000;
const HOST = "127.0.0.1";
const PORT = 3000;

function loadSessions() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("sessions.json must contain a JSON array");
    }
    return parsed;
  } catch (error) {
    if (error.code === "ENOENT") return []; // first run: no file yet
    throw error; // never overwrite corrupt data as if it were empty
  }
}

function saveSessions(sessions) {
  const temporary = `${DATA_FILE}.tmp-${process.pid}`;
  const serialized = JSON.stringify(sessions, null, 2);
  let handle;
  try {
    handle = fs.openSync(temporary, "wx");
    fs.writeFileSync(handle, serialized);
    fs.fsyncSync(handle);
    fs.closeSync(handle);
    handle = undefined;
    fs.renameSync(temporary, DATA_FILE);
  } catch (error) {
    if (handle !== undefined) {
      try { fs.closeSync(handle); } catch {}
    }
    try { fs.rmSync(temporary, {force: true}); } catch {}
    throw error;
  }
}

// Validation lives in ONE place, and the server never trusts the client.
function validateSession(body) {
  const errors = [];
  if (typeof body !== "object" || body === null) {
    return ["body must be a JSON object"];
  }
  if (typeof body.subject !== "string" || body.subject.trim() === "") {
    errors.push("subject must be a non-empty string");
  } else if (body.subject.length > 100) {
    errors.push("subject must be 100 characters or fewer");
  }
  if (typeof body.minutes !== "number" || !Number.isFinite(body.minutes)) {
    errors.push("minutes must be a number");
  } else if (body.minutes <= 0 || body.minutes > 24 * 60) {
    errors.push("minutes must be between 1 and 1440");
  }
  return errors;
}

function sendJson(res, status, data) {
  res.writeHead(status, {"Content-Type": "application/json; charset=utf-8"});
  res.end(JSON.stringify(data, null, 2));
}

const server = http.createServer((req, res) => {
  console.log(req.method, req.url);

  if (req.url === "/" && req.method === "GET") {
    try {
      const html = fs.readFileSync(PAGE_FILE, "utf8");
      res.writeHead(200, {"Content-Type": "text/html; charset=utf-8"});
      res.end(html);
    } catch (error) {
      const message = error.code === "ENOENT"
        ? "connected.html not found — create it in the tiny-api folder"
        : "could not read connected.html";
      sendJson(res, 500, {error: message});
    }
    return;
  }

  if (req.url !== "/sessions") {
    sendJson(res, 404, {error: "not found: try / or /sessions"});
    return;
  }

  if (req.method === "GET") {
    try {
      sendJson(res, 200, {sessions: loadSessions()});
    } catch (error) {
      console.error(error);
      sendJson(res, 500, {error: "could not read sessions.json"});
    }
    return;
  }

  if (req.method === "POST") {
    let raw = "";
    let bytes = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      raw += chunk;
    });
    req.on("end", () => {
      if (tooLarge) {
        sendJson(res, 413, {error: "request body is too large"});
        return;
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        sendJson(res, 400, {error: "request body is not valid JSON"});
        return;
      }
      const errors = validateSession(body);
      if (errors.length > 0) {
        sendJson(res, 400, {error: "invalid session", details: errors});
        return;
      }
      const session = {
        subject: body.subject.trim(),
        minutes: body.minutes,
        savedAt: new Date().toISOString(),
      };
      try {
        const sessions = loadSessions();
        sessions.push(session);
        saveSessions(sessions);
        sendJson(res, 201, {saved: session, total: sessions.length});
      } catch (error) {
        console.error(error);
        sendJson(res, 500, {error: "could not read or write sessions.json"});
      }
    });
    return;
  }

  sendJson(res, 405, {error: "method not allowed: use GET or POST"});
});

server.listen(PORT, HOST, () => {
  console.log(`Tiny app: http://${HOST}:${PORT}`);
  console.log(`Sessions API: http://${HOST}:${PORT}/sessions`);
});
```

Read it before running it — it is five ideas stacked: load/save (a JSON
file), validate (the one function that trusts nothing), sendJson (every
API answer has a status and a body), a page route (`/`), and data routes
(`/sessions`). Notice three easy-to-miss defenses: input stops growing after
10,000 bytes, corrupt stored data produces an error instead of quietly
becoming an empty list, and a complete temporary file replaces the live JSON
instead of truncating the only copy in place.

When a built-in call is unfamiliar — `http.createServer`, `res.end()`,
`fs.renameSync` — check it in the
[official Node.js documentation](learn/documentation/nodejs-docs.md) for
the version you run, rather than trusting an assistant's description of it.

**Phase — exercise normal and hostile requests**

## 2. Start it and talk to it

In a terminal, in the `tiny-api` folder:

```bash
node tiny-api.js
```

**You should see:** both `Tiny app: http://127.0.0.1:3000` and
`Sessions API: http://127.0.0.1:3000/sessions`
— and the terminal now *stays busy*: a server is a program that
doesn't exit. Open a **second terminal** for the requests. (`curl`
sends raw requests from the command line; on Windows use Git Bash or
PowerShell's `curl.exe`.)

Only `/sessions` answers with data today. The `/` route serves
`connected.html`, a file you write in the next tutorial — open
`http://localhost:3000` now and the server replies `500` with
`connected.html not found — create it in the tiny-api folder`. That is
your own error path working, not a mistake you made.

```bash
curl -s http://localhost:3000/sessions
```

**You should see:**

```json
{
  "sessions": []
}
```

Now store something:

```bash
curl -s -X POST http://localhost:3000/sessions -d '{"subject":"Algebra","minutes":25}'
```

**You should see:**

```json
{
  "saved": {
    "subject": "Algebra",
    "minutes": 25,
    "savedAt": "2026-07-24T10:41:50.157Z"
  },
  "total": 1
}
```

(Your timestamp will differ — it is the moment *you* saved.) Run the
GET again: your session comes back. Then open `sessions.json` in your
editor — **your API's entire database is a file you can read.** Stop
the server (Ctrl+C in its terminal) and start it again: the data is
still there, because it lives in the file, not in the program.

## 3. Attack your own server

A server that only handles polite requests is a demo. Send it five
hostile ones — predict each response first:

| # | Attack | Command |
| --- | --- | --- |
| 1 | Broken JSON | `curl -s -X POST http://localhost:3000/sessions -d '{"subject":'` |
| 2 | Missing field | `curl -s -X POST http://localhost:3000/sessions -d '{"subject":"History"}'` |
| 3 | Two bad fields | `curl -s -X POST http://localhost:3000/sessions -d '{"subject":"","minutes":-5}'` |
| 4 | Wrong path | `curl -s http://localhost:3000/nope` |
| 5 | Wrong method | `curl -s -X DELETE http://localhost:3000/sessions` |

**You should see:** in order: `request body is not valid JSON` ·
`invalid session` with `minutes must be a number` · *both* complaints
at once (`subject must be a non-empty string`, `minutes must be
between 1 and 1440`) · `not found: try / or /sessions` · `method not
allowed: use GET or POST`. Five attacks, five calm answers, zero
crashes, and `sessions.json` still contains only real data.

Now do what the
[eval lab](tutorials/projects/build-a-tiny-eval.md) taught: break the
guard on purpose. Comment out **both** the
`const errors = validateSession(body);` line **and** the whole
`if (errors.length > 0) { … }` block beneath it — commenting out only
the call leaves `errors` undefined, so the next line throws
`ReferenceError` and kills the server instead of saving garbage.
Restart, rerun attack 3 — garbage saves happily. That is what most
quickly generated backend code does in production. Put both back.

## If something goes wrong

- **`connected.html not found` at `http://localhost:3000`.** Expected on
  this page: the `/` route has nothing to serve until
  [connect a page to an API](tutorials/data-and-apis/connect-a-page-to-an-api.md)
  has you create that file. Everything here happens at
  `http://localhost:3000/sessions`.
- **`EADDRINUSE` when starting.** Something already owns port 3000 —
  usually an earlier copy of your own server you forgot to stop (a
  maintainer did exactly this while testing this tutorial). Find the
  old terminal and Ctrl+C it, or change `3000` to `3001` in the code.
- **`curl` prints nothing.** Check the server terminal — every request
  logs a line like `GET /sessions`. No line means the request never
  arrived: check the port and URL.
- **PowerShell mangles the JSON.** Windows quoting differs; use Git
  Bash, or put the JSON in a file and send `-d @body.json`.
- **The API says it cannot read `sessions.json`.** Open the file and
  repair the JSON instead of deleting it blindly. The server refuses to
  turn corrupt data into an empty list because the next save would erase
  evidence of what went wrong.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors — including the "port already in
  use" case behind `EADDRINUSE`. If the problem is in your own code rather
  than your setup, [when you're stuck](learn/when-you-are-stuck.md) gives
  the order to try: the error, the official docs, then a well-asked
  question in the right forum.

## Security boundary

This server binds explicitly to `127.0.0.1` — your machine only — which is why
it can skip authentication. **Do not put it on the internet as-is**:
a public server needs identity, rate limits, and HTTPS, and its first
hostile request arrives in minutes, not months. The five attacks you
sent are the beginner's version of what
[PortSwigger's labs](learn/practice-platforms/portswigger-web-security-academy.md)
teach in depth.

## Reflect without AI

1. Why does the server validate when the page could check first?
   (You proved the answer with attack 3.)
2. What exactly did the `try/catch` around `JSON.parse` buy you?
3. Point to the line where the client's `subject` is finally trusted.
   What happened to it before that point?

<details>
  <summary>What a strong answer names</summary>

- **On why the server checks** — A strong answer names that attack 3 arrived as
  a `curl -X POST` that never loaded a page at all, so a browser check would
  simply not have run, and cites the comment-out experiment as proof that
  `validateSession` is the only gate standing between a request body and
  `saveSessions`. *Thin:* "Server-side validation is more secure" — true, but
  with no mention that curl skipped the page entirely.
- **On the JSON.parse catch** — A strong answer names attack 1's truncated body
  `{"subject":` and says the catch converts a throw inside the `req.on("end")`
  callback — which would end the process for every other client, not just this
  request — into a `400 request body is not valid JSON`, and notes that it
  guards only the parse, which is why attack 2's well-formed but wrong body
  still needs `validateSession`. *Thin:* "It stops the server crashing" —
  without naming which request, what the client gets back instead, or what the
  catch does not cover.
- **On where subject is trusted** — A strong answer points at the `subject:
  body.subject.trim()` line inside the `const session = {…}` literal rather than
  at `saveSessions`, and traces the gates it passed on the way: the 10,000-byte
  `MAX_BODY_BYTES` cap, `JSON.parse`, `validateSession`'s string / non-empty /
  100-character checks, and the fact that the server builds a fresh three-field
  object with its own `savedAt` instead of storing what the client sent. *Thin:*
  "It is trusted when it gets saved" — naming `validateSession` alone, and
  skipping the byte cap, the `trim()`, and the rebuilt object.

</details>

## What you learned

You built and attacked a Node server with page and data routes, centralized
validation, bounded request bodies, persistence, and honest storage errors.
The transferable rule is that **a server trusts no client**: browser checks
improve feedback, but only server validation governs what is stored.

## Next step

Your API and your page still live in separate worlds. Join them:
[connect a page to your API and handle failure](tutorials/data-and-apis/connect-a-page-to-an-api.md).
