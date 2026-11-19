---
title: "Places to write and run code"
sidebar_label: "Write & run code"
sidebar_position: 4
description: Editors and places to run code on a phone, in a browser or on a desktop, teaching IDEs for beginners, and notebooks — how they differ and where to start on the device you have.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import editorsShelf from '@generated/materials-index/default/shelf-code-editors-runtimes.json';
import notebooksShelf from '@generated/materials-index/default/shelf-notebooks-dev-environments.json';

Software for writing and running code where an AI assistant is not the point:
editors for the device you have, and notebooks that mix prose with code you
can run. For an assistant that writes code with you, start with
[the tool chooser](tools/index.md).

## Short answer

**Start from the device you have.** On an Android phone, Termux gives you a
Linux environment; on an iPhone or iPad, a-Shell is a terminal with Python and Vim. In a
browser with nothing to install, vscode.dev opens the VS Code editor, without a
terminal or debugger. If you are
learning to program, a teaching IDE such as Thonny has a debugger that steps through your program.
For notebooks, Jupyter runs on your own computer and JupyterLite runs in a web
page. [Coding on a limited device](start-here/paths/limited-device.md) and
[Offline and low-bandwidth](learn/collections/offline-and-low-bandwidth.md)
walk through these routes.

## Code editors & basic developer tools \{#editors--places-to-run-code\}

Grouped by device: phones and tablets, browsers, teaching IDEs, and desktop
editors. The desktop group also holds the command-line groundwork most coding
agents assume: [Git](#shelf-entry-git), so you can diff or undo an agent's
edit; the [GitHub CLI](#shelf-entry-github-cli) for pull requests and CI
results; [Docker](#shelf-entry-docker) for running code in a container; and,
on Windows, [WSL](#shelf-entry-wsl) for a Linux shell without a virtual
machine. The last group holds creative and note-taking apps (image, vector,
audio, 3D and notes) that the offline guides link to. They are general
software, not coding tools.

<ShelfRoutes data={editorsShelf} />

Many tools elsewhere on the map say "run it with Docker". On Windows or
macOS that usually means installing a desktop app first.
[Docker Desktop](#shelf-entry-docker) is Docker's own; the Docker card
records who needs a paid subscription (larger organisations and government)
and what Windows must have. When an agent writes the Dockerfile for you,
check it against the Dockerfile reference and the building best-practices
guide in [Docker Docs (map)](/landscape?q=Docker%20Docs#landscape-entry-docker-docs):
base image choice and pinning, multi-stage builds, `.dockerignore` and a
non-root `USER`.

## Notebooks

A notebook is a document that mixes prose with code you can run, cell by
cell. The notebook software is a tool. A free GPU quota to run it on, such as
Google Colab or Kaggle, is an opportunity: see
[cloud compute](opportunities/cloud-compute/index.md).

<ShelfRoutes data={notebooksShelf} />

## Nearby shelves

Two shelves about how you work rather than where code runs have guides of
their own: [voice, screen readers and alternative input](tools/accessible-input/index.md)
and [understanding and maintaining a codebase](tools/codebase/index.md).

## The complete shelves

<ShelfLandscape
  data={[
    editorsShelf,
    notebooksShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. The order within a group is a navigation aid, not a ranking.</p>}
/>
