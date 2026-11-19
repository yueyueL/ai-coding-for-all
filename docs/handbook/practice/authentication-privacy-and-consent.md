---
title: "Authentication, privacy, and consent"
sidebar_position: 9
description: "What changes when your project has real users — sign-in versus permission, why you never store passwords yourself, minimum data, consent, and deletion."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-09-20"
---

There is a moment when a practice project stops being practice: someone
who is not you signs in. From then on you are holding other people's
data, and a mistake costs them rather than you. This chapter is the
minimum mental model for that moment — enough to review the account code
an AI writes for you and see what it left out. It is not legal advice,
and where the honest answer depends on where your users live, it says
so.

## Sign-in is not permission

Two different jobs get called "auth", and confusing them is the most
common way a working app is quietly wide open.

- **Authentication** answers *who are you?* — the sign-in screen, the
  passkey, the "log in with your account" button.
- **Authorization** answers *what are you allowed to do?* — whether
  *this* signed-in person may read *that* record.

A login screen can be flawless while authorization does not exist at
all — and that is not an exotic failure. In OWASP's Top 10 for 2025, a
free, openly maintained list of what actually goes wrong in web
applications, the number-one category is **A01:2025 – Broken Access
Control** (checked 2026-09-20).

The rule that follows is short: **every request that touches data is
checked on the server, by the server.** Hiding a button or redirecting a
page in the browser is a courtesy to honest users, not a control —
browser code runs on a stranger's machine and they can change it. The
classic proof is the URL: if changing `/notes/41` to `/notes/42` shows
you someone else's note, you have authentication and no authorization.
Why the browser can never be trusted with this is the subject of
[where data lives and how software talks](handbook/understand/where-data-lives.md).

```mermaid
flowchart LR
accTitle: Sign-in and permission are separate server checks
accDescr: A browser sends a request and session token. The server first authenticates the session, then separately checks whether that identity may use the requested record. An invalid session stops with an authentication failure; a valid identity without permission stops with an authorization failure. Only an allowed request reaches the data. Hiding a browser button does not replace either server check.
    B["Browser request<br/>plus session token"] --> I{"Server validates<br/>the identity"}
    I -- invalid --> U["Stop: not signed in"]
    I -- valid --> A{"Server checks this identity<br/>against this record and action"}
    A -- denied --> F["Stop: not allowed"]
    A -- allowed --> D["Read or change<br/>the requested data"]
    H["Hidden button or<br/>client redirect"] -. "user-interface hint only" .-> A
```

## You do not store passwords yourself

Two facts, in this order.

First, **passwords are never stored — they are hashed.** OWASP's
[Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
states that "passwords should be securely hashed using modern, adaptive
hashing algorithms (e.g., Argon2id, bcrypt, or PBKDF2), rather than
encrypted or stored in plaintext", each with a *salt* — "a unique,
randomly generated string that is added to each password as part of the
hashing process" (checked 2026-09-20). Encryption is reversible;
hashing is not, and that is the point.

Second — and this is the part beginners get backwards — **knowing that
is not an instruction to implement it.** The same OWASP page notes that
"a majority of modern languages and frameworks provide built-in
functionality to help store passwords safely", and its session guidance
is blunter still: use the built-in frameworks "versus building a home
made one from scratch, as they are used worldwide on multiple web
environments and have been tested by the web application security and
development communities over time". Password storage, email
verification, reset flows, session cookies, sign-in with an existing
account — all solved, all full of edge cases you will not think of. Use
your framework's implementation or a hosted identity service; the free
and affordable routes are cataloged in
[backend and data services](tools/backend-data/index.md), where
the cost facts stay dated.

Using a service does not make it someone else's problem. You still own
the configuration: which redirect URLs are allowed, which role can read
which table, whether sign-out really ends the session, what the default
permissions are on a new record. And the administrative or service-level
credential a dashboard hands you belongs on the server only — never in
browser code, never in a repository, the same habit as
[protect an API key](tutorials/basics/protect-an-api-key.md).

## Sessions and tokens, in plain language

You prove who you are once. After that, the server hands your browser a
**token** — a long, unguessable string — and your browser sends it back
with every later request. That is a session, and whoever holds that
string is treated as you: it is a credential, deserving the same care as
a password. Three properties do most of the work:

- **It expires.** OWASP's session guidance says "all sessions should
  implement an idle or inactivity timeout", and that "session timeout
  management and expiration must be enforced server-side" — a countdown
  in browser code protects nobody.
- **Sign-out invalidates it.** Clearing the cookie and redirecting is
  not the same as the server refusing that token afterwards. Test it:
  sign out, then replay an old request.
- **The cookie carries its guards.** OWASP calls the `HttpOnly`
  attribute "mandatory to prevent session ID stealing through XSS
  attacks" and the `Secure` attribute "mandatory to prevent the
  disclosure of the session ID through MitM (Man-in-the-Middle)
  attacks". Your framework sets both if you let it. Note what `Secure`
  presupposes: the site is served over **HTTPS**, the encrypted version
  of the web's transport. Sign-in over plain HTTP hands the session
  string to anyone on the network path. Most free hosting issues an
  HTTPS certificate automatically now, so this is usually a thing to
  *confirm* rather than a thing to build — but confirm it, on the real
  URL, before anyone signs in.

## The three attacks a login page meets first

Hashing protects passwords in your database. It does nothing about the
traffic arriving at your sign-in form, and that traffic is automated.
OWASP's Authentication guidance names the pattern in three shapes: brute
force (many passwords against one account), credential stuffing
(username-and-password pairs leaked from someone else's breach, replayed
against you because people reuse passwords), and password spraying (a
few common passwords against many accounts). Three answers, in order of
how much they buy you:

- **Offer multi-factor authentication.** OWASP is unambiguous:
  "Multi-factor authentication (MFA) is by far the best defense against
  the majority of password-related attacks, including brute-force
  attacks" (checked 2026-09-20). If you are using a hosted identity
  service or your framework's auth module, this is usually a setting
  rather than a project — turn it on, and require it for anything
  administrative.
- **Slow down repeated failures.** Rate limiting or lockout after a
  number of failed attempts, with the counter attached to the right
  thing: OWASP notes that "the counter of failed logins should be
  associated with the account itself, rather than the source IP address,
  in order to prevent an attacker from making login attempts from a
  large number of different IP addresses." An attacker has many
  addresses; your user has one account.
- **Reject passwords that are already public.** OWASP recommends
  blocking common and previously breached passwords, which services and
  downloadable lists exist to check for you. This is the direct
  countermeasure to credential stuffing, and it costs your users
  nothing but a re-try.

An AI asked to "add login" will produce the form, the hash, and the
session, and will very rarely produce any of these three unless you ask.
That is the specific gap this section exists to close.

## Collect the least you can — and say what you collect

Every field on a form is a liability you volunteered for. Ask five
questions before adding one: which user task fails without it, could the
task work with something less precise or less permanent, who can read it
(including you and every vendor in the chain), how long does it stay,
and what is the damage if it leaks. If you cannot answer, do not collect
the field yet — a form builder makes date of birth, precise location, or
a government ID number one click away, and the ease is not a reason.

Whatever you do collect, write the plain sentence somewhere a user can
find it: what you collect, why, and who else receives it. If that
sentence is embarrassing to write, the problem is the collection, not
the sentence.

## Consent, and the quiet default

Consent is a decision the person makes, not a box you pre-ticked on
their behalf. Keep the optional separate from the necessary, so that
agreeing to use your app is not silently agreeing to marketing or
tracking. Leave optional things unchecked. Make withdrawing as easy as
agreeing was — a setting, not an email to support.

Privacy rules also differ by where your users live and who they are.
Children, students, employees, patients, financial data, biometrics, and
precise location all raise the bar. An AI will produce a confident
paragraph declaring your app compliant with any law you name; that
paragraph is not evidence, and a real service needs qualified review
rather than a generated reassurance.

## What a deletion request actually means

When someone asks you to delete their account, they mean their data —
not a hidden row that is still there. Before you launch, know every
place a person's data lives: the main database, backups, logs, analytics,
your email or payment provider, caches, and any third-party service you
forward records to. A deletion you cannot carry out is a promise you are
already breaking.

The clearest published expectation comes from EU data protection law,
which reaches you if any of your users are in the EU. The European
Commission's
[information for individuals](https://commission.europa.eu/law/law-topic/data-protection/information-individuals_en)
says "the company or organisation must respond to your requests without
undue delay and at the latest within 1 month", while being explicit that
"the right to erasure is not an absolute right" — it gives way, for
instance, where processing is necessary for freedom of expression and
information, for compliance with a legal obligation, or for the exercise
of legal claims (checked 2026-09-20). Other places have
their own rules; the practical lesson travels regardless. Design so that
deletion is possible, and answer promptly.

## If you find a flaw in someone else's project

Sooner or later you will notice something broken in a project you do not
own — a key committed to a public repository, a URL that shows you data
it should not. What you do next matters more than the finding. CERT/CC,
the coordination center at Carnegie Mellon, defines **coordinated
vulnerability disclosure** as "the process of gathering information from
vulnerability finders, coordinating the sharing of that information
between relevant stakeholders, and disclosing the existence of software
vulnerabilities and their mitigations to various stakeholders including
the public". The order there is the whole idea: tell the people who can
fix it, then the public.

- **Report privately first.** GitHub's documentation on
  [privately reporting a security vulnerability](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately)
  states that "if a public repository has private vulnerability reporting
  enabled, anyone can submit a private vulnerability report to the
  repository maintainers". If it is not enabled, its guidance is to
  follow "the instructions in the security policy for the repository, or
  by creating an issue asking the maintainers for a preferred security
  contact" — asking for a channel, not describing the bug in public
  (checked 2026-09-20).
- **Send what a maintainer can act on:** the affected version or URL, the
  smallest reproduction that shows the problem, the impact you actually
  observed without exaggeration, what you did and did not test, and how
  to reach you.
- **Do not publish working exploit detail**, a live secret, or a real
  person's record — not in an issue, not in a blog post, not in a
  screenshot. Redact, and give the maintainer time to fix before public
  discussion.
- **Do not go looking.** Probing a live service you have no permission to
  test is not research because your intentions were good. Noticing
  something is different from attacking it.

The same reporting shape works on this site, and
[report a problem](help/report-a-problem.md) is the short version with a
copyable template: it starts from finding a project's `SECURITY.md`,
where this section starts from private reporting, and the two agree on
everything that matters. Use whichever entry point the project gives you.

The other kind of disclosure — being honest that AI helped write your
code — is a separate obligation, covered in
[whose code is it](handbook/practice/whose-code-is-it-licensing-and-attribution.md).

## Before you let real people in

- Every server route that reads or writes data checks *who is asking*.
- Changing an ID in a URL returns "not allowed", not someone else's record.
- The live URL is HTTPS, and sign-in is never reachable over plain HTTP.
- Repeated failed logins are slowed or locked out, counted per account.
- Multi-factor authentication is available, and required for admin access.
- Sign-out and expiry really invalidate the session — tested, not assumed.
- No password, token, session ID, or full personal record reaches a log.
- Every field on my form has a task that fails without it.
- Optional things are unchecked by default and can be withdrawn.
- I know every place a person's data lives, so deletion is a promise I can keep.
- Admin and service credentials are server-side only.

## Go deeper

Free, official, and worth reading before you ship — all checked
2026-09-20:

- **[OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)**
  — multi-factor authentication, lockout, breached-password blocking,
  and the generic responses that stop error messages from revealing who
  has an account: "Login failed; Invalid user ID or password."
- **[OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)**
  — the source for the hashing section above, including current
  algorithm and work-factor guidance.
- **[OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)**
  — timeouts, cookie attributes, and what sign-out must actually do.
- **[OWASP Top 10](https://owasp.org/www-project-top-ten/)** — the 2025
  release, where broken access control is ranked first.
- **[NIST Privacy Framework](https://www.nist.gov/privacy-framework)** —
  "a voluntary tool ... intended to help organizations identify and
  manage privacy risk", free to download.
- **[The CERT Guide to Coordinated Vulnerability Disclosure](https://certcc.github.io/CERT-Guide-to-CVD/)**
  — the full treatment of reporting well.

## Related

- [Security basics for AI-assisted coding](handbook/practice/security-basics-for-ai-coding.md)
  — the everyday habits this chapter assumes.
- [Where your code goes](handbook/practice/where-your-code-goes.md) — the
  privacy of what *you* paste, as opposed to what your users hand you.
- [Security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) — the recurring practice.
- [Report a problem](help/report-a-problem.md) — the same disclosure
  discipline as a two-minute template, for this site or any project.

**Next in the handbook:** [Operating and maintaining what you build](handbook/practice/operating-and-maintaining-what-you-build.md)
