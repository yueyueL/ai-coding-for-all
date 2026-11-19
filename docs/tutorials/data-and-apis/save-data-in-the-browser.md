---
title: Save your project data in the browser
sidebar_position: 2
description: "Give a page memory with localStorage: save, load, inspect, and clear data — then corrupt it on purpose and make your code survive that gracefully."
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides]
---

> **Status: experimental.** The save/load logic passes the maintainer harness;
> real-device browser walkthroughs remain pending. If a step's output differs,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a page that remembers your study sessions across refreshes
and restarts, plus the skill of inspecting, breaking, and repairing
saved data · **Time:** 30–45 minutes · **Device:** phone or computer
with a browser · **Cost:** free · **Account:** none

Your [study-session tracker](tutorials/projects/build-a-study-session-tracker.md)
— like every page so far — has amnesia: refresh, and everything is
gone. The fix needs no server and no account, because every browser
ships a small key-value store called **localStorage**. The
[handbook chapter](handbook/understand/where-data-lives.md) explains
where this sits among the places data can live; here you build it.

Load is a filter, not a read. Missing, corrupt, or wrong-shaped stored
data must fall back without killing the page.

```mermaid
flowchart TD
accTitle: localStorage load never trusts the stored value
accDescr: On load the page asks localStorage for a key. Missing data, unreadable JSON, or a value that is not the expected list all take the same safe empty fallback. Only a well-shaped list becomes the working sessions, and a later save writes that list back.
    A[Page loads] --> B[Read the key]
    B --> C{Value missing?}
    C -->|yes| D[Use an empty list]
    C -->|no| E{JSON parses?}
    E -->|no| D
    E -->|yes| F{Is it the expected list?}
    F -->|no| D
    F -->|yes| G[Use the saved sessions]
    D --> H[Page stays usable]
    G --> H
    H --> I[A later save writes the list]
```

**Phase — add and inspect persistence**

## 1. Add the saving functions

Create `memory.html` (or add this to your tracker). The rules that
matter are all in `loadSessions`: **never trust saved data** — it can
be missing, corrupted, or the wrong shape, and your page must survive
all three:

```html
<!DOCTYPE html>
<html>
<body>
  <h1>Sessions that survive refresh</h1>
  <p>
    <label>Subject <input id="subject"></label>
    <label>Minutes <input id="minutes" type="number"></label>
    <button id="addBtn">Add session</button>
    <button id="clearBtn">Clear all</button>
  </p>
  <ul id="list"></ul>
  <script>
    const STORAGE_KEY = "study-sessions-v1";

    function loadSessions() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        return []; // first visit: nothing saved yet
      }
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          return []; // saved data is not what we expect: start fresh
        }
        // keep only entries that look like sessions; ignore anything broken
        return parsed.filter(
          (s) =>
            s !== null &&
            typeof s === "object" &&
            typeof s.subject === "string" &&
            typeof s.minutes === "number",
        );
      } catch {
        return []; // saved data is corrupted: start fresh rather than crash
      }
    }

    function saveSessions(sessions) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    }

    function addSession(subject, minutes) {
      const sessions = loadSessions();
      sessions.push({subject, minutes, savedAt: new Date().toISOString()});
      saveSessions(sessions);
      return sessions;
    }

    function clearSessions() {
      localStorage.removeItem(STORAGE_KEY);
    }

    function render() {
      const list = document.getElementById("list");
      list.innerHTML = "";
      for (const s of loadSessions()) {
        const item = document.createElement("li");
        item.textContent = s.subject + " — " + s.minutes + " min";
        list.appendChild(item);
      }
    }

    document.getElementById("addBtn").onclick = () => {
      const subject = document.getElementById("subject").value.trim();
      const minutes = Number(document.getElementById("minutes").value);
      if (subject === "" || !(minutes > 0)) {
        alert("Please enter a subject and a positive number of minutes.");
        return;
      }
      addSession(subject, minutes);
      render();
    };
    document.getElementById("clearBtn").onclick = () => {
      clearSessions();
      render();
    };
    render();
  </script>
</body>
</html>
```

Run it with any route from
[save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md).

## 2. Prove that it remembers

1. Add two sessions — say Algebra 25 and History 40.
2. **Refresh the page.** Both are still there. That has never happened
   in your projects before.
3. Close the tab entirely, reopen the file. Still there.

**What persists and what doesn't:** the data survives refreshes and
restarts *on this browser, on this device*. It does not follow you to
another browser, another device, or another person — that upgrade
needs [a server](start-here/glossary.md#server); the next step is
[build a tiny JSON API](tutorials/data-and-apis/build-a-tiny-json-api.md).

## 3. See where it actually lives

You can inspect the stored text yourself. On a computer, open the
browser console
([how](tutorials/basics/read-your-first-error-message.md)) and type:

```js
localStorage.getItem("study-sessions-v1")
```

**You should see:** one line of JSON text, like:

```text
[{"subject":"Algebra","minutes":25,"savedAt":"2026-07-24T10:42:29.264Z"},{"subject":"History","minutes":40,"savedAt":"2026-07-24T10:42:29.264Z"}]
```

That string *is* your saved data — no magic, just text under a key.
(On a phone, the **Clear all** button covers the reset case right here;
the corruption experiments in section 4 need a console, so use the
[phone route](start-here/paths/limited-device.md#phone-lane) editors —
Acode, Spck Editor,
or vscode.dev — each shows errors in a built-in
console panel rather than the mobile browser menu (layouts vary; if yours
shows no console panel, tell us). The same panel is the stand-in from
[reading errors](tutorials/basics/read-your-first-error-message.md).)

**Phase — challenge stored data**

## 4. Break it on purpose

The difference between code that works and code that survives is what
happens when the data is bad. Type these in the browser console — on a
phone, the [phone route](start-here/paths/limited-device.md#phone-lane)
editors named above are the stand-in (the same console panel you used to
[read errors](tutorials/basics/read-your-first-error-message.md)):

1. **Corrupt it:** `localStorage.setItem("study-sessions-v1", "{not json at all")` —
   refresh. **You should see:** an empty list, no crash. The `catch`
   path just ran.
2. **Wrong shape:** `localStorage.setItem("study-sessions-v1", '"just a string"')` —
   refresh. Empty list again: valid JSON is not the same as *expected*
   JSON, and the array check just earned its keep.
3. **Half-broken:** save an array containing one good session and one
   piece of junk, refresh, and only the good session survives — the
   filter kept the salvageable part.

Predict each outcome before you try it. Then try removing the
`try/catch` and re-running experiment 1 — *now* it breaks, and you
know exactly what those four lines were for. Put them back.

## If something goes wrong

- **Nothing saves at all.** Some browsers block storage in private/
  incognito mode or for `file://` pages — try the online-editor route
  or normal browsing mode.
- **The list is empty after your experiments.** That is the safety
  code working: broken data loads as an empty list. Add a session and
  carry on.
- **It saves on your laptop but not your phone.** It saved on both —
  separately. localStorage is per-browser, per-device; that is the
  limitation, not a bug.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs, the no-console phone case, and environment errors.

## Privacy boundary

localStorage is readable by anyone at that browser, and by any script
on the same page. Fine for study sessions; wrong for anything private
on a shared computer — the
[where-your-code-goes chapter](handbook/practice/where-your-code-goes.md)
covers the shared-machine rules. Never store passwords or keys here.

## Reflect without AI

1. In your own words: what is the difference between "valid JSON" and
   "the JSON my page expects"? Your experiments 1 and 2 showed it.
2. Which failure would have annoyed a real user most, and what did the
   code do instead?

<details>
  <summary>What a strong answer names</summary>

- **On valid versus expected JSON** — A strong answer separates the two gates by
  line: `{not json at all` never survives `JSON.parse`, so the `catch` returns
  `[]`, while `'"just a string"'` parses perfectly and is stopped only by
  `Array.isArray(parsed)` — and it notices `parsed.filter` is a third gate,
  checking that each entry's `subject` is a string and `minutes` is a number.
  *Thin:* Saying valid JSON is "formatted right" and expected JSON is "what my
  page wants," without naming which line rejected which experiment.
- **On which failure hurts most** — A strong answer picks one specific
  experiment from section 4, says what the person at the screen would have lost
  — a dead page like the one you got after deleting the `try/catch`, or every
  earlier session gone — and names the exact fallback that ran instead: the
  `catch` returning `[]`, the `Array.isArray` check, or `parsed.filter` keeping
  the good session and dropping the junk. *Thin:* Answering "corrupted data, and
  the code handled it," with no screen-level consequence and no line named.

</details>

## What you learned

You saved, loaded, inspected, and cleared browser data, then made the page
survive missing, malformed, and wrong-shaped values. `localStorage` remains
per browser and device and is not a place for passwords or keys.

## Next step

Your data survives refresh — on one device. To share it between
devices or people, it has to move to a server:
[build a tiny JSON API without a framework](tutorials/data-and-apis/build-a-tiny-json-api.md)
(computer needed), or read
[where data lives](handbook/understand/where-data-lives.md) first.
