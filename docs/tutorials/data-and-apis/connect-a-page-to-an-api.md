---
title: Connect a page to an API — and handle failure
sidebar_position: 4
description: "Make a page and your tiny server talk with fetch(): load and save across the boundary, then kill the server mid-session and make the page fail politely instead of mysteriously."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides]
---

> **Status: experimental.** The same-origin page, fetch logic, and both
> failure paths below were executed against the running API; broader
> on-device testing across browsers and operating systems is pending.
> If a step differs,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a page whose data lives on your server — loading, saving,
and surviving the server's death with a clear message instead of a
blank screen · **Time:** 45–60 minutes · **Device:** computer, with
**Cost:** free · **Account:** none · **Prerequisites:**
[build the tiny API](./build-a-tiny-json-api.md)

The browser tutorial gave your page memory on *one device*. The API
tutorial gave you a server. This is the missing wire: **fetch()**, the
browser function that sends requests — and, more importantly, the
discipline of assuming the wire can break, because on real networks
it does.

The page and the server are separate. A dead server must produce a
message, not a blank screen.

```mermaid
flowchart TD
accTitle: fetch across the page-server boundary
accDescr: The page sends fetch to the local server. A reachable server that returns well-shaped JSON becomes a successful load or save. A down server, a non-OK status, or an unexpected body all become an on-page error message so the UI never dies from an uncaught exception.
    A[Page] -->|fetch| B{Server reachable?}
    B -->|no| C[Show an error on the page]
    B -->|yes| D{Status OK and JSON expected?}
    D -->|no| C
    D -->|yes| E[Update the page from the data]
```

**Phase — make the boundary explicit**

## 1. Write two functions that assume failure

The pattern to internalize: every call across the boundary returns
either `{ok: true, ...data}` or `{ok: false, message}` — *never* an
exception that kills the page, *never* silence:

```js
async function fetchSessions() {
  let response;
  try {
    response = await fetch("/sessions");
  } catch {
    return {ok: false, message: "Could not reach the server. Is it running?"};
  }
  if (!response.ok) {
    return {ok: false, message: "Server error: " + response.status};
  }
  const data = await response.json();
  return {ok: true, sessions: data.sessions};
}

async function postSession(subject, minutes) {
  let response;
  try {
    response = await fetch("/sessions", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({subject, minutes}),
    });
  } catch {
    return {ok: false, message: "Could not reach the server. Is it running?"};
  }
  const data = await response.json();
  if (!response.ok) {
    return {
      ok: false,
      message: "Rejected: " + (data.details ? data.details.join("; ") : data.error),
    };
  }
  return {ok: true, saved: data.saved};
}
```

Note the two *different* failures: the `catch` fires when the server
is unreachable (network-level); the `!response.ok` branch fires when
the server answered but said no (application-level). Users need
different messages for these, because the fixes are different.

## 2. The page around them

Create `connected.html` in your `tiny-api` folder — same form as the
browser tutorial, but the list now comes from the server. The API server
from the previous tutorial serves this file at `/`, so the page and data
share one origin (the same scheme, host, and port):

```html
<!DOCTYPE html>
<html>
<body>
  <h1>Sessions, served</h1>
  <p role="status" id="status">Loading…</p>
  <p>
    <label>Subject <input id="subject"></label>
    <label>Minutes <input id="minutes" type="number"></label>
    <button id="addBtn">Add session</button>
  </p>
  <ul id="list"></ul>
  <script>
    // paste fetchSessions and postSession from step 1 here

    function setStatus(text) {
      document.getElementById("status").textContent = text;
    }

    async function refresh() {
      const result = await fetchSessions();
      if (!result.ok) {
        setStatus(result.message);
        return;
      }
      setStatus(result.sessions.length + " session(s) on the server");
      const list = document.getElementById("list");
      list.innerHTML = "";
      for (const s of result.sessions) {
        const item = document.createElement("li");
        item.textContent = s.subject + " — " + s.minutes + " min";
        list.appendChild(item);
      }
    }

    document.getElementById("addBtn").onclick = async () => {
      const subject = document.getElementById("subject").value.trim();
      const minutes = Number(document.getElementById("minutes").value);
      const result = await postSession(subject, minutes);
      if (!result.ok) {
        setStatus(result.message);
        return;
      }
      await refresh();
    };
    refresh();
  </script>
</body>
</html>
```

(The status line uses `role="status"` so screen readers announce
changes — server messages are exactly the kind of feedback that must
not be visual-only.)

**Phase — prove success and failure**

## 3. Run the happy path

1. Start the server: `node tiny-api.js`.
2. Open **`http://localhost:3000`** in your browser. Do not double-click
   `connected.html`: that creates a `file://` page with a different origin,
   and the browser will block its API requests unless the server implements
   a separate security mechanism called CORS.
3. **You should see:** the status line report the sessions already in
   `sessions.json` from the API tutorial.
4. Add "Chemistry, 30". The list updates — and if you refresh, or
   open the page in a *different browser*, it is still there. That is
   the difference a server makes: the data now lives in one shared
   place.
5. Try an invalid save (empty subject, minutes −10). **You should
   see** the status line show the *server's* verdict:
   `Rejected: subject must be a non-empty string; minutes must be between 1 and 1440` —
   the validation you built, surfacing in the page you built.

## 4. Kill the server

The experiment that separates this tutorial from every happy-path
demo:

1. With the page working, go to the server terminal and press
   **Ctrl+C**. The server is now dead.
2. In the page, try to add a session.
3. **You should see:** `Could not reach the server. Is it running?` —
   a calm sentence, not a blank page, not a cryptic console error a
   beginner would never find.
4. Restart the server, add again — it works. The page needed no
   reload: each request is independent, so recovery is automatic.

Now remove the `try/catch` from `postSession`, kill the server, and
try once more — the failure becomes an unhandled console error and a
button that silently does nothing. *That* is what most generated
frontend code does. Restore the `try/catch`.

## If something goes wrong

- **"Could not reach the server" even though it's running.** Check the
  server terminal for the `GET /sessions` log line. Nothing? The page
  may have been opened as a file — the address bar must start with
  `http://localhost:3000`, not `file://`. A line but still failing? An
  old copy of the server may own the port
  (`EADDRINUSE` on restart confirms it) — hunt down the stray terminal;
  a maintainer hit exactly this while testing.
- **It works on `localhost` but a friend can't open your page.** As
  designed: `localhost` means *this machine*. Serving other people is
  a [deployment topic](handbook/understand/the-ai-assisted-development-lifecycle.md)
  — and requires the security work the API tutorial deferred.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors like the port and origin traps
  above.

## Extend your tracker (the capstone)

Take your [study-session tracker](tutorials/projects/build-a-study-session-tracker.md)
and give it real persistence — pick your lane:

- **Browser lane (any device):** wire in the
  [localStorage functions](tutorials/data-and-apis/save-data-in-the-browser.md)
  so the tracker's log survives refresh. Add one check row: *refresh
  page → previous sessions still listed*.
- **Computer lane:** point the tracker at your tiny API with the two
  functions above. Add two check rows: *second browser sees the same
  data* and *server killed → tracker shows the polite message*.

Either way, run your check table again end-to-end — persistence has a
way of breaking things that worked ("why is the list doubled after
save?") and your table is what catches it.

## Reflect without AI

1. Your page now fails two different ways (unreachable vs. rejected).
   Explain the difference to an imaginary teammate in two sentences.
2. What did the server-kill experiment prove that no amount of
   happy-path testing could?

<details>
  <summary>What a strong answer names</summary>

- **On unreachable vs. rejected** — A strong answer says which branch produces
  which message — the `catch` around `fetch("/sessions")` fires because no
  response arrived at all, while `!response.ok` fires because the server
  answered and refused (that is where the `data.details` text comes from) — and
  ends on the fixes being different: restart `node tiny-api.js` versus fix the
  subject and minutes fields. *Thin:* Restating the two labels as "a network
  error and a validation error" without naming which line of `fetchSessions` or
  `postSession` catches which.
- **On the server-kill test** — A strong answer names behavior that only became
  visible with the server gone — what the Add button did once you deleted the
  `try/catch` from `postSession`, and what the page did after you restarted the
  server — instead of the general virtue of handling errors. *Thin:* "It proved
  my error handling works," a claim the happy path already supports, with
  nothing named about what changed when the `try/catch` came out.

</details>

## What you learned

You crossed the browser/server boundary with `fetch()` while assuming the wire
can break. Every call returns data or a visible failure, and killing the server
proved the difference between unreachable and rejected requests. That explicit
failure contract is what turns a happy-path demo into an application.

## Next step

You have crossed the browser/server boundary — the last conceptual
wall between "a page" and "an application." Your tracker now keeps its
data, which makes it ready to show: turn it into proof with a
[project README](tutorials/share/write-a-project-readme.md), the first
stop in the [Share & advance track](tutorials/share/index.md). To follow
the engineering road instead, see where it goes in
[the lifecycle chapter](handbook/understand/the-ai-assisted-development-lifecycle.md),
or take the same rigor to
[the eval lab](tutorials/projects/build-a-tiny-eval.md) if you came
here before it.
