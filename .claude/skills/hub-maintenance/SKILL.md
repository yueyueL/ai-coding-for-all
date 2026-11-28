---
name: hub-maintenance
description: Change AI Coding for All's content — add, update, verify, close, retire, connect, rename, move, merge or remove a tool, course, resource, opportunity, person or organization — or work through the maintenance worklist (expired deadlines, stale evidence, missing relationships, gaps), through the repository's change-request interface. Use for requests like "add this course and connect it to ChatGPT", "update this student offer", "review the expired opportunities", "rename this tool", "merge these duplicates", "prepare a pull request for this resource".
---

# Hub maintenance

Read `AGENTS.md` at the repository root and follow it. In short:

- `npm run hub -- model` shows the content model.
- `npm run hub -- worklist` / `npm run hub -- brief <task>` show what needs doing.
- Every change is a JSON change request (`npm run -s hub -- new <op> > request.json`), checked with `npm run hub -- plan <file> --fetch` and applied with `npm run hub -- apply <file> --fetch --receipt receipt.json`. The apply step writes the records, regenerates and validates; renames, merges and removals rewrite every reference. Commit the files it lists and the request (as `maintenance/requests/<id>.json`); the receipt's `body` is the pull request body. Exception (AGENTS.md, step 5): a request that removes personal data stays out of the repository, and its pull request body is written by hand without repeating what was removed.
- `maintenance/README.md` is the guide, `maintenance/rules.md` the rules, `maintenance/playbooks/` the playbooks (verify, connect, discover, restructure; fix and review for bugs and pull-request reviews; daily-routine and monitor for unattended runs and the sources they watch).

When the owner is directing you in this session, the actor is `{"kind": "human", "name": "<their name>, directing Claude Code"}`; on a schedule or in CI it is `{"kind": "agent", …}`, and the run follows `maintenance/playbooks/daily-routine.md`. Work on a branch and open a pull request; do not push to `main`, merge or deploy unless they ask.
