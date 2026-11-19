---
title: "Where data lives and how software talks"
sidebar_position: 5
description: "The missing map between 'I built a page' and 'I understand software': browser versus server, requests and JSON, where data can be stored, why validation exists, and why secrets can never live in browser code."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

You have built a page that works — and then it forgets everything the
moment you refresh. This chapter is the map for the next territory:
where data can actually live, how two programs talk to each other, and
the handful of rules that separate a page from a system. The
[Data & APIs tutorials](tutorials/data-and-apis/index.md) turn each
idea here into something you run.

## Two programs, two worlds

Every web thing you use involves two programs. The **browser** runs on
*your* device: it draws pages and runs the JavaScript that came with
them. A **[server](start-here/glossary.md#server)** is a separate program that answers requests. During
development it can run on the same computer as your browser; after
deployment it usually runs on a remote computer. Either way, the two
programs do not share variables or memory — they communicate by sending
messages.

That one fact explains most of what follows: anything the browser has,
the person using it can read; anything shared between users must go
through a server; and anything the server accepts must be checked,
because a request is only data, not proof that a polite page or trusted
person sent it.

## The conversation: request and response

The messages have a fixed shape. The browser sends a **request** —
"**GET** `/sessions`" means *give me the sessions*, "**POST**
`/sessions`" with a body means *here is a new session, store it*. The
server sends back a **response**: a status code (200 means fine, 404
means no such thing, 400 means your request made no sense) and usually
some data. That is the entire dance. Every app you have ever used —
chat, banking, games — is these two moves, repeated.

An **[API](start-here/glossary.md#api-application-programming-interface)** (application programming interface) is just the list of
requests a server has agreed to answer. When a tool's entry in our
catalog says "API," it means "a server you can send requests to,"
nothing more mystical than that.

## JSON: the shared language

The data inside requests and responses is usually **JSON** — plain
text that both sides can turn back into structured data:

```json
{"subject": "Algebra", "minutes": 25}
```

You already know it: it is JavaScript's object syntax, frozen into
text. Because it is just text, it can be saved to a file, printed,
read by any language — and *malformed*, which is why the receiving
side always parses it inside a safety net.

## The three places data can live

| Place | Survives refresh? | Shared between users? | You control it? |
| --- | --- | --- | --- |
| A variable in your page | No | No | Yes, until refresh |
| Browser storage (localStorage) | Yes, on that device+browser | No | Yes — anyone at that browser can see or clear it |
| A server (file or database) | Yes | Yes, if the server allows | Whoever runs the server |

A **[database](start-here/glossary.md#database)** is, for now, just "a server-side place built for data
that got serious" — faster to search and safer under many users than
a plain file. Our [tiny API tutorial](tutorials/data-and-apis/build-a-tiny-json-api.md)
deliberately uses a plain JSON file so you can open it and *look*;
graduating to a real database changes the tools, not the concepts.

## Validation: the server trusts no one

Browser code can check input to be helpful — but anyone can bypass
the browser entirely and send a raw request. So the server checks
*everything* it receives: is `subject` a non-empty string? is
`minutes` a number in a sane range? If not: status 400 and a clear
error, never a crash and never a silent save of garbage.

This is not paranoia about your users; it is arithmetic about the
internet. A public server receives requests from scripts, scanners,
and mistakes within minutes of existing. **The browser checks to be
polite; the server checks to survive.**

## Who are you? Authentication, in one paragraph

Real APIs usually need to know *who* is asking — that is
**authentication**: you present a secret (a password, a token, an API
key), and the server maps it to an identity before deciding what
you're allowed to do. Our tiny API skips it on purpose (it runs only
on your own machine), but every real service's "create an API key"
step is exactly this. Treat such keys like cash:
[protect an API key](tutorials/basics/protect-an-api-key.md) is the
practice run.

## Why secrets can never live in browser code

Here is the trap that catches beginners and AI assistants alike:
**everything delivered to the browser is public.** The person using
your page can open developer tools and read every line of JavaScript
you sent — including any API key you pasted into it. "But I minified
it" does not help; the text is still there.

So the rule is structural, not stylistic: secrets live on the server
(or in your local environment), and the browser talks to *your*
server, which holds the key and talks to the paid service. If a page
needs a secret to work, the page is the wrong place for that work.

Every rule above comes from one line on the map — the boundary
between the two programs:

```mermaid
flowchart LR
accTitle: The boundary between the browser and your server
accDescr: Everything delivered to the browser — the page, its JavaScript, and any client-side check — is readable by the person using your page, so that check is only polite. A GET or POST to /sessions crosses the boundary to your server, whose validation checks everything, answers the page with 200, 400 or 404, and alone guards the data in its file or database. A raw request from a script or scanner starts outside the browser and reaches that same validation, skipping the page's check entirely. The secret API key sits behind that validation on the server, and the server alone attaches it when it calls the paid service.
    subgraph B["The browser (someone else's device): all of it is readable"]
        P["The page and<br/>its JavaScript"] --> C["Client-side check<br/>(polite only)"]
    end
    subgraph S["Your server"]
        V["Validation<br/>checks everything"] --> D["Data<br/>(file or database)"]
        V --> K["The secret<br/>API key"]
    end
    R["Raw request<br/>(a script or scanner)"]
    C -->|"GET or POST<br/>/sessions"| V
    V -->|"200 / 400 / 404"| P
    R -->|"skips the browser<br/>entirely"| V
    K -->|"key attached here"| X["Paid service"]
```

## The mistakes AI-generated backend code actually makes

When you ask an assistant for server code, verify these five things —
they are exactly where generated code goes wrong, and three of them
are invisible when you only test the happy path:

1. **No validation** — the generated endpoint saves whatever arrives.
   Send it garbage on purpose (our tutorials show how) and watch.
2. **Secrets in the wrong place** — a key pasted into browser-side
   code or committed to the repository.
   [Gitleaks](tools/quality/gitleaks.md) catches the second; only your
   eyes catch the first.
3. **Trusting client-side checks** — validation in the page, nothing
   on the server.
4. **Errors that crash instead of answer** — malformed JSON taking the
   whole server down rather than returning a 400.
5. **Doing everything the prompt implied** — an endpoint that also
   deletes, or answers on every path, because "handle requests" was
   read generously. Compare what you asked for with every route the
   code actually answers.

None of this requires reading server code like an expert. It requires
sending your own server five hostile requests and reading what comes
back — the [generation-verification loop](handbook/practice/verify-everything.md),
aimed at a new target.

## What you can now do

Run the ideas: [save data in the browser](tutorials/data-and-apis/save-data-in-the-browser.md)
(phone or computer), then [build the tiny JSON API](tutorials/data-and-apis/build-a-tiny-json-api.md)
(computer), then [connect a page to it and handle failure](tutorials/data-and-apis/connect-a-page-to-an-api.md).
The [lifecycle chapter](handbook/understand/the-ai-assisted-development-lifecycle.md)
shows where this sits in the whole of real software work.

**Next in the handbook:** [What the research actually says](handbook/understand/what-the-research-says.md) — the dated, source-linked findings behind the hype.
