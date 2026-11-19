---
title: "MCP servers & registries: overview"
sidebar_position: 1
description: Understand MCP, try a no-account lab, or choose one server for a specific job, with access and safety checks before connecting it.
---

An **[MCP](start-here/glossary.md#mcp-model-context-protocol) server** is
software that gives an AI application access to particular tools or data
through a shared protocol. For example, one server might expose library
documentation; another might let an agent work with a repository. A
**registry** helps you find servers.

You do not need to install an MCP server to start learning AI coding. Use
this page when you want to understand the connection or give an assistant
one specific ability.

Each name below opens its Landscape card for dated evidence and official
links.

## Short answer

- **I want the idea, without installing anything:** read
  [MCP in one paragraph](handbook/grow/understanding-agents.md#mcp-in-one-paragraph).
- **I want to see it work:** try
  [MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md).
  Allow 45–60 minutes on a computer with Node.js. No account, model, SDK,
  or API key is needed. The tutorial is **experimental**: the server and
  message exchange were verified, but connecting it through a live
  assistant's UI still needs a walkthrough.
- **I already have a job for an assistant:** go to
  [choose this if](#choose-this-if) and pick one server for that job.
  Read its dated card, then the
  [checks before connecting](#before-you-connect-one) below.
- **I want to see which servers exist:** the
  [registries](#registries-find-a-server) list public servers. Read the
  [checks before connecting](#before-you-connect-one) before you add one.

An **AI application** hosts the connection, an **MCP client** manages it,
and the **server** supplies tools or data; a registry only helps you find
that server. Servers can run on your computer or remotely. These terms
follow the [official architecture overview](https://modelcontextprotocol.io/docs/learn/architecture)
(checked 2026-10-18).

### Before you connect one

Write down what the new connection needs to do. Then check:

1. **Publisher and setup:** use the publisher's official instructions and
   check that your assistant supports that server's transport and version.
2. **Reach:** identify which files, accounts, or services it can read or
   change. Use a practice project and narrow permissions for the first run.
3. **Cost and exit:** check whether the server, underlying service, and
   model calls have separate charges, and find how to disconnect it and
   revoke its credentials.

If you cannot explain its reach, pause at the
[security caveats](#evidence-and-important-caveats) before granting access.
For clients, frameworks, and other software that speaks MCP, use the wider
[MCP and tool integration topic](/landscape?topic=mcp-and-tools).

### If you want to learn the protocol, not just install a server

Follow this sequence when you want to build an integration yourself. You
can stop after the lab and return to the references when you need them.

1. **What it is, in a paragraph:**
   [Understanding coding agents](handbook/grow/understanding-agents.md#mcp-in-one-paragraph).
   Read this before anything with code in it.
2. **Write one yourself:**
   [MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md) —
   a working server in one file, no SDK, no account, no model. Writing the
   protocol by hand is what makes the rest of this list readable.
3. **Then read the specification you just implemented half of:**
   [modelcontextprotocol.io](https://modelcontextprotocol.io/specification/latest).
   It is short, and after step 2 the vocabulary is already yours; that link
   opens whichever revision is current, and the
   [Model Context Protocol card](learn/documentation/index.md#shelf-entry-model-context-protocol)
   names that revision with the date we last checked it. To hear about the
   next one, follow two of the people who maintain it:
   [Den Delimarsky](/people#person-den-delimarsky) writes up specification
   changes on his blog, and
   [David Soria Parra](/people#person-david-soria-parra), who co-created the
   protocol, posts specification releases on X as they land. The
   [People page filtered to MCP](/people?topic=mcp-and-tools) lists everyone
   else the Hub follows on it, security researchers included.
4. **Install someone else's, carefully:** the job-shaped list below, and the
   caveats section at the foot of this page — a server's own description of
   its tools is text your model will act on.
5. **Go deeper, in a language you already use:**
   [MCP for Beginners](learn/courses/ai-assisted-development/microsoft-mcp-for-beginners.md)
   (note there which specification revision it targets), or the
   [Hugging Face MCP Course](/landscape?q=Hugging%20Face%20MCP%20Course#landscape-entry-hugging-face-mcp-course).
6. **Check your own server against the protocol:**
   [MCP Inspector](/landscape?q=MCP%20Inspector#landscape-entry-mcp-inspector)
   to click through what it exposes,
   [MCP Conformance](/landscape?q=MCP%20Conformance#landscape-entry-mcp-conformance)
   to test it against the specification, and
   [MCPJam](/landscape?q=MCPJam#landscape-entry-mcpjam) when you want
   repeatable evaluation runs over its tools, with a model you supply. Then
   [Damn Vulnerable MCP Server](/landscape?q=Damn%20Vulnerable%20MCP%20Server#landscape-entry-damn-vulnerable-mcp-server)
   if you want to see the failure modes rather than read about them.

## WebMCP: tools supplied by a web page

A website can offer an agent a structured action, such as searching its
catalogue, instead of making the agent infer every button from the page.
**WebMCP** proposes a browser API for a site's own JavaScript to describe
and run those tools. A page exposing actions this way is a different setup
from installing a server in a desktop MCP client.

This is still experimental. The
[16 October community draft](https://webmachinelearning.github.io/webmcp/)
explicitly says it is **not a W3C Standard** and is not on the Standards
Track. [Chrome's guide](https://developer.chrome.com/docs/ai/webmcp)
describes an origin trial from Chrome 149 and local testing; this does not
establish support in every browser (checked 2026-10-20).

For a normal website, keep the human interface working and add agent tools
as a progressive enhancement. For an assistant, treat page-supplied tool
descriptions and results as untrusted input. Browser availability, tool
permissions and the model/service used by a demo are separate setup choices;
WebMCP does not itself provide a model or free inference.

## Choose this if...

Pick the job, then open the card. The card is the evidence; this list
does not copy prices, quotas, or version floors.

### Code context

- **[Serena](/landscape?q=Serena#landscape-entry-serena)** — semantic code retrieval and editing.
- **[Context7](/landscape?q=Context7#landscape-entry-context7)** — current, version-specific library
  documentation.
- **[GitMCP](/landscape?q=GitMCP#landscape-entry-gitmcp)** — any public
  GitHub repository's docs as a hosted remote server, with nothing to
  install.
- **[Microsoft Learn MCP Server](/landscape?q=Microsoft%20Learn%20MCP%20Server#landscape-entry-microsoft-learn-mcp-server)**
  — Microsoft and Azure documentation and code samples as a remote server
  with no sign-in.

### Browser

- **[Playwright MCP](/landscape?q=Playwright%20MCP#landscape-entry-playwright-mcp)** — drive a browser from
  an MCP client.
- **[Chrome DevTools MCP](/landscape?q=Chrome%20DevTools%20MCP#landscape-entry-chrome-devtools-mcp)** — control
  and inspect a live Chrome browser.

### Repo

- **[GitHub MCP Server](/landscape?q=GitHub%20MCP%20Server#landscape-entry-github-mcp-server)** — repositories,
  issues, pull requests, and workflows.

### Platforms you already use

A platform's own server acts with your account on that platform, so what
the agent can change is whatever that account, token or connected app can
change. Point it at a test project or account first.

- **[AWS MCP Servers](/landscape?q=AWS%20MCP%20Servers#landscape-entry-awslabs-mcp-servers)**
  — AWS Labs' servers for AWS documentation, infrastructure, databases and
  cost. The local ones act with the AWS credentials on your machine. AWS now
  names Agent Toolkit for AWS as their successor; the card says what that
  means for this repository.
- **[Figma MCP server](/landscape?q=Figma%20MCP%20server#landscape-entry-figma-mcp-server)**
  — design context and code from your Figma files for a coding agent, and it
  can write layers back to the canvas; what you may call depends on your plan
  and seat.
- **[Zapier](/landscape?q=Zapier#landscape-entry-zapier)** — Zapier MCP acts
  in the apps you connect to Zapier, and writes and runs code when no
  ready-made action fits, so connect only the apps the job needs.
- **Supabase and Firebase** — both offer an MCP server for the project you
  already have. The [Supabase](tools/backend-data/supabase.md#connecting-a-coding-agent-mcp)
  and [Firebase](tools/backend-data/firebase.md#good-to-know) pages say what
  each can reach and how to narrow it.
- **[Sentry](/landscape?q=Sentry#landscape-entry-sentry)** — its card records
  MCP access on the free plan.
- **GitHub** — see [GitHub MCP Server](#repo) under Repo.

### Memory

- **[MCP Knowledge Graph Memory Server](/landscape?q=MCP%20Knowledge%20Graph%20Memory%20Server#landscape-entry-mcp-knowledge-graph-memory-server)**
  — a local JSONL file of entities, relations, and observations.

### Isolation

- **[Container Use](/landscape?q=Container%20Use#landscape-entry-container-use)** — throwaway containers
  and git branches so parallel agent runs stay off your working tree.
- **[ToolHive](/landscape?q=ToolHive#landscape-entry-toolhive)** — each MCP
  server in its own container, network isolation on by default, and
  per-request policies on which client may call which tool.

### Registries: find a server

- **[Smithery](/landscape?q=Smithery#landscape-entry-smithery)** — a registry and managed MCP
  connections.
- **[Docker MCP Catalog and Toolkit](/landscape?q=Docker%20MCP%20Catalog%20and%20Toolkit#landscape-entry-docker-mcp-catalog-and-toolkit)**
  — catalogs, profiles, and a gateway for running servers.
- **[Official MCP Registry](/landscape?q=Official%20MCP%20Registry#landscape-entry-official-mcp-registry)**
  — the MCP project's own list of public servers. A listing is a claim by
  whoever published it, not a review by the project.

## Choose something else if...

- **You do not yet have an assistant:** start with a
  [chat assistant](../chat-assistants/index.md). MCP plugs into a tool you
  already use; it is not a first coding tool.
- **You want to check code you already have:** use
  [code review & testing](../quality/index.md), not a new server.
- **You want the protocol in your fingers, not a product:** stay on the
  [MCP tutorial](tutorials/projects/connect-a-tool-with-mcp.md).

## Evidence and important caveats

A server is software with real access to whatever it connects. Before you
plug one in, run the same check you would on a
[package](start-here/glossary.md#package), and read the
[prompt-injection section](handbook/practice/security-basics-for-ai-coding.md#the-three-ingredients-that-make-an-agent-dangerous)
of security basics: adding a single tool can give an agent untrusted
input, private files, and a way to send data out in the same session.
[Understanding coding agents](handbook/grow/understanding-agents.md#mcp-in-one-paragraph)
says the same in one paragraph: vet the publisher, source, permissions,
and configuration.

That check is about the install moment, and one risk outlives it. A server
does not only *do* things — it *describes* them, and those descriptions go
into the model's context as text it will act on. A tool's name, its
description and its annotations are written by whoever wrote the server, and
they are read every session, before you type anything. The specification is
explicit about this: clients "MUST consider tool annotations to be untrusted
unless they come from trusted servers"
([tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools),
revision 2026-07-28). A server can also change what it advertises after you
approved it, so "I read the tool list once" is not the same as "I know what it
says now." With
[Playwright MCP](/landscape?q=Playwright%20MCP#landscape-entry-playwright-mcp)
the list can change page by page: when the browser has the experimental WebMCP
API turned on, the tools a page registers join the agent's tool list by
default, and the list follows whichever tab is open. Its release notes say to
treat those tools as untrusted input, and its card says how to turn them off.

That risk has been measured, not only argued.
[MCPTox](/landscape?q=MCPTox#landscape-entry-mcptox) wrote malicious
instructions into the descriptions of real tools taken from 45 live servers and
put them in front of twenty model settings; its card carries the success rates,
the refusal rates and the study's own limits, and
[what the research actually says](handbook/understand/what-the-research-says.md#agents-are-a-separate-security-question-and-it-has-its-own-numbers)
sets them beside a second benchmark that measured the same channel and got a
lower number. Neither is a verdict on any particular server. What they are good
for is calibration: a description you have not read is not a small risk, and
the model declining on your behalf is not a control.

Practically: prefer servers whose source you can read, keep the number you run
small enough that you could list them from memory, and when an agent proposes
a tool call you did not expect, read the tool's own description *and the
arguments the call is asking for* before approving it. A description that reads
fine can still ask for a file, a key or a scope the job does not need.

To check a server rather than take it on trust, run a scanner over it.
[Cisco AI Defense MCP Scanner](/landscape?q=Cisco%20AI%20Defense%20MCP%20Scanner#landscape-entry-cisco-ai-defense-mcp-scanner)
inspects one before you use it; its local analyzers need no credentials, and
its optional engines are configured separately.
[Snyk Agent Scan](/landscape?q=Snyk%20Agent%20Scan#landscape-entry-snyk-agent-scan)
finds the agent configurations, MCP servers and skills already on your
machine and sends defined metadata to Snyk's API for analysis, so it needs a
Snyk account. Its card records the catch: scanning a stdio entry can execute
that entry's configured command, so scan an untrusted configuration inside a
sandbox — and "a finding does not certify safety."

If you are writing a server rather than installing one, two guides are
written for you. The MCP project's own
[MCP Security Best Practices](/landscape?q=MCP%20Security%20Best%20Practices#landscape-entry-mcp-security-best-practices)
catalogues attacks and their mitigations — confused deputy, token
passthrough and SSRF among them — and OWASP's
[A Practical Guide for Secure MCP Server Development](/landscape?q=A%20Practical%20Guide%20for%20Secure%20MCP%20Server%20Development#landscape-entry-owasp-secure-mcp-server-development)
covers authentication and authorization, input validation, session isolation
and hardened deployment. If the server is remote and needs sign-in, the
[MCP authorization specification](/landscape?q=MCP%20authorization%20specification%20%282026-07-28%29#landscape-entry-mcp-authorization-spec)
is the normative chapter: OAuth 2.1 over HTTP transports, with token
passthrough forbidden. A local stdio server should not follow it; it reads
its credentials from the environment instead.

Deploying that remote server is a separate step from securing it. For a worked
version,
[Build a remote MCP server (Cloudflare)](/landscape?q=Build%20a%20remote%20MCP%20server%20%28Cloudflare%29#landscape-entry-cloudflare-remote-mcp-server-guide)
deploys one over HTTP in both a public and an OAuth-authenticated variant. It
is written for one host, so read it for the shape of the remote case rather
than as the only way to run one.

A server can also arrive without you choosing it. A repository you clone can
carry an `.mcp.json` — configuration your agent runs, not prose it has to be
persuaded by — and
[How tools see your codebase](handbook/understand/how-tools-see-your-codebase.md#the-same-file-in-somebody-elses-repository-is-not-a-note-to-you)
says what to look at before you start an agent in a folder you did not write.

One more number belongs here, and it is about capability rather than attack.
[MCP-Universe](/landscape?q=MCP-Universe#landscape-entry-mcp-universe) scores
agents on tasks that run against real MCP servers rather than simulated ones,
and the card records how far the best model gets. Connecting a server gives an
agent an ability; it does not give it competence — worth knowing before you add
a tenth one to solve what the ninth did not.

Some of these projects move quickly, or their cards label them beta,
experimental, or recently acquired. That lifecycle note lives on the card
with a date; this page does not repeat it.

The job list above names only servers and registries you would plug in, and
tools that run them. Clients, frameworks and everything else that *speaks*
MCP are on the [MCP and tool integration](/landscape?topic=mcp-and-tools)
topic.

Vetting a server is one step of a longer route that runs from permissions to
a sandbox to checking that the sandbox holds.
[Use coding agents safely](learn/use-coding-agents-safely.md) puts that
route in order.
