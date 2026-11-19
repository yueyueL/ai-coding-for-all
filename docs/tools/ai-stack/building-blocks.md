---
title: "Building blocks for AI applications"
sidebar_position: 2
description: Frameworks, visual builders, document and web ingestion, retrieval, agent memory, sandboxes and guardrails — what each layer adds to a model-backed feature and when you need it.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import frameworksShelf from '@generated/materials-index/default/shelf-agent-application-frameworks.json';
import visualBuildersShelf from '@generated/materials-index/default/shelf-visual-agent-workflow-builders.json';
import ingestionShelf from '@generated/materials-index/default/shelf-context-ingestion-parsing.json';
import retrievalShelf from '@generated/materials-index/default/shelf-retrieval-vector-stores.json';
import memoryShelf from '@generated/materials-index/default/shelf-agent-memory.json';
import sandboxesShelf from '@generated/materials-index/default/shelf-agent-sandboxes-code-execution.json';
import guardrailsShelf from '@generated/materials-index/default/shelf-ai-application-safety-guardrails.json';

The parts you add around a model call once one call is not enough. The
[AI application stack](tools/technical-inventory.md) says when each one
becomes necessary. Evals, tracing and red-team tools, which check what these
parts do, are in [AI evals & observability](tools/evals-observability/index.md).

## Short answer

**Add these one at a time, and only for a need you can name.** Your own
documents come first, through
[Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md),
which needs no vector database. Reach for a framework only when the feature
has several steps, tools or state. If generated code or tool calls will run,
a sandbox comes before anything that can reach your files.

## Agent frameworks & MCP tools \{#agent--application-frameworks\}

Libraries you import into the application you are building: agent frameworks,
typed output, MCP and tool integration, and SDKs for the interface. A
framework holds the loop that a
[tiny agent](tutorials/projects/build-a-tiny-agent.md) writes by hand.

<ShelfRoutes data={frameworksShelf} />

For the interface itself, beside the JavaScript SDKs:
[Streamlit](#shelf-entry-streamlit) builds a chat app in Python, and its
official tutorial needs a model key only at its last step.
[CopilotKit](#shelf-entry-copilotkit) connects a React, Vue or Angular front
end to an agent built with LangChain, Google ADK, CrewAI and others; its team
also created
[AG-UI](/landscape?q=AG-UI#landscape-entry-ag-ui-protocol), a protocol for
streaming an agent's messages, tool calls and state to an interface.

## No-code agent & workflow builders \{#visual-agent--workflow-builders\}

The same jobs on a canvas: connect a model, documents and tools by dragging
blocks, then run the flow as an app or an API. Most can be self-hosted, and
most also sell a hosted plan.

## Read documents & web pages into an app \{#document--web-ingestion\}

Tools that turn PDFs, scans, office files and web pages into text a model can
use, search the web for an agent, and split long text into pieces. For a
scanned PDF on an ordinary laptop with no GPU,
[OCRmyPDF](#shelf-entry-ocrmypdf) adds a searchable text layer using the
[Tesseract](#shelf-entry-tesseract-ocr) engine, which reads images, not PDFs,
in more than 100 languages; both must be installed on your machine.

For an existing PDF collection, [MinerU](#shelf-entry-mineru) offers a
choice before heavier models: use **Flash native-text extraction** for a
PDF with a text layer, **Basic** for small-model OCR, formulas and tables on
CPU, then consider **Standard** for complex layouts with a vision model.
Native-text extraction does not read scanned pages. Start with a few pages
and compare the result with the original; the card links current tier,
installation and 3.x-to-4.x migration guidance.

<ShelfRoutes data={ingestionShelf} />

## Search your data: RAG & vector stores \{#retrieval--vector-stores\}

Where the pieces are stored and searched when a request arrives. A first
retrieval feature can start inside the database you already use.

<ShelfRoutes data={retrievalShelf} />

## Memory for agents you build \{#agent-memory\}

Memory keeps what an agent learned between sessions: facts about a user,
earlier decisions, results of past work. Retrieval searches documents you
supplied; memory is written by the agent as it works.

<ShelfRoutes data={memoryShelf} />

## Sandboxes for agents & generated code \{#agent-sandboxes--code-execution\}

Places to run code a model wrote, or to keep an agent away from your real
files and network. A sandbox narrows what code can reach. It is not a complete
security boundary on its own.

<ShelfRoutes data={sandboxesShelf} />

## Guardrails & content filters \{#ai-application-safety--guardrails\}

Checks on what goes into and comes out of the model: guardrail frameworks,
safety classifier models, privacy filters and output checkers. A guardrail
catches the cases it was written or trained for; test it with the
[red-team tools](tools/evals-observability/index.md) before you rely on it.

## The complete shelves

<ShelfLandscape
  data={[
    frameworksShelf,
    visualBuildersShelf,
    ingestionShelf,
    retrievalShelf,
    memoryShelf,
    sandboxesShelf,
    guardrailsShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. The order within a group is a navigation aid, not a ranking.</p>}
/>
