# LucidTab: guide for Claude Code

Premium new tab replacement for Edge, Chrome, Brave, Vivaldi and Opera (Manifest V3), installed unpacked and kept
current by its own GitHub Releases updater. It is a browser launcher, not a dashboard.

**Read [AGENTS.md](AGENTS.md) first.** It holds the shared rules (structure, workflow, validation,
privacy, releases). This file only adds what is specific to Claude Code sessions, so the two never
disagree.

## Resuming work

Conversation memory is not a source of truth here; the repository is. At the start of a session, and
after any context compaction, read in this order:

1. [docs/PROGRESS.md](docs/PROGRESS.md): what is done, in flight, and known to be broken.
2. [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md): milestones and their exit criteria.
3. [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md): the owner's full brief. Never oversummarise it.
4. [DESIGN.md](DESIGN.md) before touching anything visible, [ARCHITECTURE.md](ARCHITECTURE.md) before
   touching storage, updates or the manifest.

Update PROGRESS.md at every milestone and before a session ends.

## Autonomy

The owner expects end-to-end work: decide, build, look at the result, fix it, document it, commit.
Do not ask about things documentation, an experiment or a sensible default can settle. Do ask before:
destructive or irreversible actions, anything that needs credentials, or a choice between materially
different products. Autonomy never covers exposing secrets, weakening security, force-pushing, or
touching the owner's real browser profile.

## Working on design

Design is a first-class requirement. A visual change is not finished until you have looked at
screenshots of it in **every** preset (Lucid is the flagship), light and dark, with 20+ shortcuts. `npm run shots` produces
them from real Edge.

## Practical notes

- Never write a browser's name in the interface. Take it from `src/core/which.ts`; the `browser` suite checks this.
- Commands, structure and rules: [AGENTS.md](AGENTS.md). Release steps: [docs/RELEASE.md](docs/RELEASE.md).
- Tests drive Edge with throwaway profiles through `e2e/edge.mjs`. Never point it at a real profile.
- Edge profiles fail in deeply nested folders (path length), so keep them in the temp folder.
- Folders created in `%LOCALAPPDATA%` by a sandboxed session may be visible to that session only. Test a
  real install from a normal terminal.
- When changing something that exists, run its e2e suite before and after, and keep stored data readable.
