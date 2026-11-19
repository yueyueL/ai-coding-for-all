---
title: "MCP: give your AI tool one new ability"
sidebar_position: 10
description: "Write a ~70-line MCP server in plain Node — no SDK — that exposes one tool, then drive it with real initialize / tools-list / tools-call messages and read the actual responses it sends back."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides]
---

> **Status: experimental.** The Node v22 server and JSON-RPC transcripts
> were verified end to end. Connecting it through a live tool's current UI
> still needs a maintainer walkthrough. If a step differs,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a working MCP server you typed yourself — one tool, spoken
over real JSON-RPC — plus the exact messages a tool sends it and the
replies it sends back · **Time:** 45–60 minutes · **Device:** computer
with Node.js installed — nothing on the hub installs it for you, so if
`node --version` fails, start at
[common setup problems](help/common-setup-problems.md#node-and-npm); the
reading works on a
phone · **Cost:** free · **Account:** none — no API key, no model call

**MCP** (Model Context Protocol) is a standard plug for giving AI tools
new abilities: instead of every assistant inventing its own way to reach
your files, your notes, or a database, a **server** exposes some
abilities and any **client** that speaks MCP can use them. The handbook
already [explains agents](handbook/grow/understanding-agents.md) as a
model in a loop with tools; MCP is simply how that loop reaches a tool
that lives *outside* the assistant.

Reading that is not owning it. Here you build the server side yourself —
the exact thing a real assistant would connect to — with **no SDK and no
model**, so every run is free and reproducible. Like the
[tiny agent lab](./build-a-tiny-agent.md), you type the code and watch
the machine work.

## What you will and won't run

Be clear from the start, because this tutorial is honest about its
seams:

- **Executed (you run it):** the server, and a hand-driven "client" —
  you pipe real JSON-RPC messages into the server over stdin and read
  its real replies on stdout. That is the whole protocol, working.
- **Concept (you read it):** wiring the server into a live assistant.
  Each tool's config file and menu differ and move, so we point you at
  the official docs rather than print steps that would rot.

**Phase — build the server**

## 1. Define one ability

MCP messages are [JSON-RPC 2.0](https://www.jsonrpc.org/specification):
each request is a small JSON object with a `method` and an `id`, and the
server answers with a matching `id`. The **stdio** transport — the
simplest one — sends one JSON message per line over standard input and
output. No network, no SDK. Create `notes-server.js`:

```js
// notes-server.js — a minimal MCP server in plain Node, no SDK.
// It speaks JSON-RPC 2.0 over stdin/stdout, one JSON message per line,
// and exposes exactly one tool: read_notes.

const NOTES =
  "Study notes: 1) An MCP server exposes tools. " +
  "2) The AI decides when to call them. " +
  "3) You decide which servers to run.";

// MCP revisions are dates. This server understands these, newest first.
const VERSIONS = ["2026-07-28", "2025-11-25", "2024-11-05"];
// The subset that uses the initialize handshake (2025-11-25 and earlier).
const LEGACY = ["2025-11-25", "2024-11-05"];

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}
```

`NOTES` is the ability: one fixed string the assistant cannot see until
it asks. `send` is the only way the server ever speaks — one JSON object
per line, exactly as the transport requires. `VERSIONS` and `LEGACY` are
explained in the next section.

## 2. Answer the three messages that matter

An MCP session is a short conversation. The client says *hello*
(`initialize`), asks *what can you do?* (`tools/list`), then *do it*
(`tools/call`). Add the handler:

```mermaid
sequenceDiagram
accTitle: The MCP initialization and tool-call sequence
accDescr: The client initializes the session and receives a matching response, sends an initialized notification that receives no reply, lists the server's tools, and then calls one tool. Request and response ids stay paired.
    participant C as MCP client
    participant S as MCP server
    C->>S: initialize (id 1, protocol version)
    S-->>C: result (id 1, agreed version)
    C->>S: notifications/initialized (no id)
    Note over C,S: A notification receives no response
    C->>S: tools/list (id 2)
    S-->>C: tool list (id 2)
    C->>S: tools/call read_notes (id 3)
    S-->>C: tool result (id 3)
```

```js
function handle(request) {
  const { id, method, params } = request;

  if (method === "server/discover") {
    // Newer clients ask this FIRST, instead of guessing a version. The field
    // names come from the specification, not from taste: supportedVersions,
    // and identity under a prefixed _meta key.
    send({
      jsonrpc: "2.0",
      id,
      result: {
        resultType: "complete",
        supportedVersions: VERSIONS,
        capabilities: { tools: {} },
        _meta: {
          "io.modelcontextprotocol/serverInfo": {
            name: "notes-server",
            version: "0.1.0",
          },
        },
      },
    });
  } else if (method === "initialize") {
    // Agree on a version: echo the client's if we speak it, else offer ours.
    // initialize is the legacy handshake, so only offer handshake-era versions.
    const asked = params && params.protocolVersion;
    const agreed = LEGACY.includes(asked) ? asked : LEGACY[0];
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: agreed,
        capabilities: { tools: {} },
        serverInfo: { name: "notes-server", version: "0.1.0" },
      },
    });
  } else if (method === "tools/list") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        tools: [
          {
            name: "read_notes",
            description: "Return the study notes as plain text.",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      },
    });
  } else if (method === "tools/call") {
    if (params && params.name === "read_notes") {
      send({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: NOTES }] },
      });
    } else {
      // An unknown TOOL is not an unknown METHOD, and it is not a tool
      // execution error either. The spec splits these deliberately: a tool
      // that ran and failed returns a normal result with isError: true, so the
      // model can read the message and try again. An unknown tool name is a
      // PROTOCOL error — the request itself is wrong — and gets a JSON-RPC
      // error with code -32602.
      send({
        jsonrpc: "2.0",
        id,
        error: {
          code: -32602,
          message: "Unknown tool: " + (params && params.name),
        },
      });
    }
  } else if (method === "ping") {
    // Either side may ping to check the other is alive. The answer is empty.
    send({ jsonrpc: "2.0", id, result: {} });
  } else if (id !== undefined) {
    // A request we don't recognize: reply with an error, not silence.
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: "Method not found: " + method },
    });
  }
  // Notifications (no id), e.g. notifications/initialized: do nothing.
}
```

Notice the shape of a tool result: a list of `content` items. The
assistant reads that text the way it reads any other observation — it is
data flowing *into* the model, which is exactly why the safety note at
the end matters.

### Read the dated protocol version

MCP has revisions, and they are dated strings in `YYYY-MM-DD` form
rather than `v2.1`-style numbers — the date records when backwards
incompatible changes were last made. Checked on 2026-08-17, the
specification's *current* revision is **2026-07-28**.

**There are now two eras, and this matters more than the dates.** In
**2025-11-25 and earlier**, the client and server agreed one version for
the whole session, in the `initialize` handshake — that is the exchange
the diagram above shows. From **2026-07-28**, every request carries its
own version in an `io.modelcontextprotocol/protocolVersion` key inside
`_meta`, the server accepts or rejects each request independently with an
`UnsupportedProtocolVersionError` listing what it does support, and a
client that wants to know up front calls **`server/discover`** — which the
specification describes as "a mandatory RPC that returns the server's
supported protocol versions, capabilities, and identity in a single
request."

That is why the handler answers `server/discover` as well as
`initialize`. A server that only knows the handshake replies "Method not
found" to a modern client's very first message, and no amount of editing
`VERSIONS` fixes that — the client is not asking for a version it lacks,
it is asking a question the server cannot hear. The specification
explicitly allows serving both eras at once, and this server does the
readable half of that: it answers the discovery call and the handshake.
It does **not** implement per-request version rejection; if you build on
this, read
[versioning](https://modelcontextprotocol.io/specification/versioning)
and its backward-compatibility page before you ship.

In the handshake path, the server negotiates one revision for the
session, and it picks from `LEGACY`, not `VERSIONS`. The specification
says "An `initialize` request selects legacy semantics", and it defines
legacy as `2025-11-25` and earlier. So offering `2026-07-28` in reply to
`initialize` would offer a revision that has no handshake. The server
echoes a supported client version or offers its newest handshake-era
one; an incompatible client may then disconnect. Always returning the
server's favorite version can pass the manual test below yet fail
against a real client.

## 3. Read the mail off stdin

The transport is line-delimited, so buffer input and cut it at each
newline:

```js
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline;
  while ((newline = buffer.indexOf("\n")) !== -1) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (line) handle(JSON.parse(line));
  }
});
```

That is the entire server — about seventy lines, no dependencies.

**Phase — drive and inspect the protocol**

## 4. Be the client

You do not need a real assistant to prove the server works; you need to
send it the same three messages one would. Pipe them in over stdin
(each is one line of JSON). On macOS or Linux:

```bash
printf '%s\n' \
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"test","version":"0"}}}' \
'{"jsonrpc":"2.0","method":"notifications/initialized"}' \
'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
'{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"read_notes","arguments":{}}}' \
| node notes-server.js
```

**You should see:** exactly three replies — one per message that carried
an `id`, and *nothing* for the `notifications/initialized` line, because
a notification is a message that wants no answer:

```text
{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"notes-server","version":"0.1.0"}}}
{"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"read_notes","description":"Return the study notes as plain text.","inputSchema":{"type":"object","properties":{}}}]}}
{"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"Study notes: 1) An MCP server exposes tools. 2) The AI decides when to call them. 3) You decide which servers to run."}]}}
```

Match the three ids to the three questions: `1` hello, `2` here are my
tools, `3` here is the note. That handshake is the whole protocol — a
real assistant runs the same exchange, only faster and with the model
choosing when to send message `3`. Reply `1` came back with the same
`protocolVersion` the client asked for: that is the agreement, made.

Now the message a 2026-era client sends first. Ask what the server
supports, without guessing:

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":0,"method":"server/discover"}' | node notes-server.js
```

**You should see:** every revision this server speaks, in one reply,
before any version has been chosen:

```text
{"jsonrpc":"2.0","id":0,"result":{"resultType":"complete","supportedVersions":["2026-07-28","2025-11-25","2024-11-05"],"capabilities":{"tools":{}},"_meta":{"io.modelcontextprotocol/serverInfo":{"name":"notes-server","version":"0.1.0"}}}}
```

That is the difference between the two eras in one line: the handshake
*negotiates* a version, discovery *reports* the list and lets the client
choose.

Now watch the other branch. Ask for a version this server has never
heard of:

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"1.0.0","capabilities":{},"clientInfo":{"name":"test","version":"0"}}}' | node notes-server.js
```

**You should see:** the server answer with its newest handshake-era
revision instead of the one it was handed:

```text
{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"notes-server","version":"0.1.0"}}}
```

A real client now decides: speak `2025-11-25`, or hang up. That decision
is why the version belongs in the reply and not in a comment.

Now prove the error path. Ask for something the server does not offer:

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":9,"method":"resources/list"}' | node notes-server.js
```

**You should see:** a clean error rather than a crash or silence —
a server that fails loudly is a server you can debug:

```text
{"jsonrpc":"2.0","id":9,"error":{"code":-32601,"message":"Method not found: resources/list"}}
```

A `ping` is different: it is a method every MCP party must answer, even
though it asks for nothing. The specification says the receiver "MUST
respond promptly with an empty response":

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":"123","method":"ping"}' | node notes-server.js
```

**You should see:**

```text
{"jsonrpc":"2.0","id":"123","result":{}}
```

A client that pings and gets "Method not found" back may decide the
server is broken and drop the connection.

**On Windows,** `printf` is not a command. Put the four messages of the
first block in a plain text file instead — one JSON message per line, no
blank lines — and feed the file in. Saved as `messages.txt`, this route
was run for this page and produced the same three replies:

```bash
node notes-server.js < messages.txt
```

That exact line works in Git Bash (installed with Git for Windows) and
on macOS and Linux. In PowerShell, which has no `<` redirection, the
equivalent is `Get-Content messages.txt | node notes-server.js` — a
sensible translation, but one nobody has walked through for this page.

**Phase — transfer the mechanism**

## 5. Connect it to a real tool conceptually

You have built and proven the hard half. The remaining half is
configuration, and it is genuinely simple in shape: assistants that
support MCP keep a small config file that lists servers to launch, each
as *a command to run*. For a stdio server like yours the entry is a
map whose one key is your server, whose value is the command `node` and
the argument path to `notes-server.js`. VS Code reads `.vscode/mcp.json`
with a top-level `servers` map; Claude Desktop and Cursor call the same
map `mcpServers`. Check your tool's key name. The tool spawns that
process, speaks the exact JSON-RPC you just watched, and
your `read_notes` tool appears in its tool list.

Two things go wrong here more than anything else. The first is the path:
use the full path to `notes-server.js`, because the tool launches the
process from a working directory you did not choose. The second is the
version — a client that speaks only revisions your `LEGACY` list does
not contain will get your newest handshake-era revision back and may
refuse the session outright. Its log will name the version it wanted;
adding that string to both `LEGACY` and `VERSIONS` is usually the whole
fix.

We are not printing per-tool click-paths here, because those menus and
file locations move and an untested walkthrough would mislead you.
Instead, use the official docs for whichever tool you run — search its
documentation for "MCP" or "Model Context Protocol", find where it
declares servers, and register `node /full/path/notes-server.js`. If you
run Cursor or VS Code, the Hub's cards for
[Cursor Docs](/landscape?q=Cursor%20Docs#landscape-entry-cursor-docs) and
[VS Code agents docs](/landscape?q=VS%20Code%20agents%20docs#landscape-entry-vs-code-agents-docs)
link the official documentation, and both cover MCP servers. For a
gentle, cross-language course on the protocol before you wire anything
in, work through
[Microsoft's MCP for Beginners](learn/courses/ai-assisted-development/microsoft-mcp-for-beginners.md).
When the job needs a maintained server rather than your toy one,
[MCP servers & registries](tools/mcp-servers/index.md) groups them by job,
each with its dated card.

## Safety: a server runs code and sees what you expose

Before you ever add *someone else's* server to a real assistant, sit
with what you just built:

- **A server is a program that runs on your machine.** Adding one to an
  assistant means agreeing to run its code. Only add servers whose
  source you can read, or that you trust the way you'd trust any
  dependency. Yours exposes a harmless string; a real one might read
  files, hit a database, or call the network.
- **A server sees exactly what it exposes — and no more.** Your
  `read_notes` hands over one fixed note. A server that exposes your
  home folder hands over your home folder. Give a server the narrowest
  ability that does the job.
- **Tool results flow into the model as data.** The text your tool
  returns is read by the assistant the same way it reads a file or a web
  page — so the prompt-injection lesson from the
  [tiny agent lab](./build-a-tiny-agent.md) applies directly to MCP
  tool output. The discipline in
  [working with agents](handbook/grow/understanding-agents.md#manage-one-safely) and
  [security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) is the same discipline
  here.
- **A tool's description is text the model obeys.** The assistant decides
  when to call `read_notes` by reading the description you wrote in
  section 3. That means a description is not documentation for humans —
  it is instructions to the model, arriving from whoever wrote the
  server. It can also say something different next week than it said on
  the day you approved it, because you installed a program, not a
  snapshot. Read the descriptions of any server you add, and treat a
  changed one the way you would treat a changed install script.
- **The danger is often the combination, not any single server.** This is
  the part that is easy to miss, because each server can look reasonable
  on its own. One that reads your files is fine. One that fetches web
  pages is fine. Together, in the same assistant, you have untrusted text
  arriving from the web, private data within reach, and a way to send
  data out — the three ingredients from
  [security basics](handbook/practice/security-basics-for-ai-coding.md),
  assembled by accident. Nothing warns you when adding the second server
  completes the set, so the check is yours to run, and it is worth
  running each time you add one.

To practise these attacks on a server built to be vulnerable,
[Damn Vulnerable MCP Server](/landscape?q=Damn%20Vulnerable%20MCP%20Server#landscape-entry-damn-vulnerable-mcp-server)
runs its challenges in Docker, tool poisoning and rug pulls among them. To
run each server you add in its own container with its network limited, see
[ToolHive](/landscape?q=ToolHive#landscape-entry-toolhive). A repository you
clone can carry its own `.mcp.json` — server configuration your agent runs
rather than reads — and
[How tools see your codebase](handbook/understand/how-tools-see-your-codebase.md#the-same-file-in-somebody-elses-repository-is-not-a-note-to-you)
says what to check before you start an agent there.
[Use coding agents safely](learn/use-coding-agents-safely.md) is the ordered
route these checks belong to, from the risk to checking that your sandbox
holds.

## If something goes wrong

- **`node: command not found`.** Node isn't installed or isn't on your
  path. No tutorial on this hub installs it, so this is a real first-time
  step and not something you skipped:
  [common setup problems](help/common-setup-problems.md#node-and-npm) is
  the route, and the [Help section](help/index.md) covers the rest of
  the setup snags.
- **The client and the server disagree about the version.** Read the
  client's log for the first message it sent. If it sent `initialize`
  with a revision this server does not list, the server answers with its
  newest handshake-era revision instead, and a strict client is allowed
  to hang up — adding that string to both `LEGACY` and `VERSIONS` is the
  fix. If it sent `server/discover`, the version list is not the problem:
  that is a 2026-era client, and a server without the discovery branch
  answers "Method not found" to the first thing it ever says. Adding
  version strings will not help; the discovery branch is what it is
  waiting for.
- **A `SyntaxError` about JSON.** One of the piped message lines was
  edited and is no longer valid JSON — a stray quote or a missing brace.
  Copy the `printf` block again exactly; each message must be one line.
- **No output at all.** On some shells the multi-line `printf` needs the
  trailing backslashes intact and no space after them. Try it as a
  single long line, or check the file name you ran matches
  `notes-server.js`.
- **Still stuck.** The [Help page](help/index.md) has the "we're going
  in circles" exit; a typo in typed code is normal, and finding it is
  the skill.

## What you learned

You built and drove an MCP server: version negotiation, tool description,
tool call, and error over JSON-RPC. Connecting a tool now has a concrete
meaning—launch a program that answers those messages. Before adding a server,
ask: *can I inspect what runs, and how little can I expose?*

## Next step

Turn the same honesty on your agents' *outputs*:
[build a tiny eval](./build-a-tiny-eval.md) grades an agent across many
tasks instead of trusting one run — the natural partner to giving an
agent new abilities. For the protocol in depth across languages, the
[MCP for Beginners course](learn/courses/ai-assisted-development/microsoft-mcp-for-beginners.md)
picks up where this lab stops.

When you stop hand-writing JSON-RPC, use a library that speaks the protocol
for you: the [MCP official SDKs](/landscape?q=MCP%20official%20SDKs#landscape-entry-mcp-official-sdks)
build servers and clients in your language, and in Python
[FastMCP](/landscape?q=FastMCP#landscape-entry-fastmcp) builds servers,
clients and their transports. The three messages you answered by hand are
still what goes over the wire.
