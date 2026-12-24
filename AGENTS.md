# LucidTab: guide for coding agents

Applies to every tool and contributor. Claude Code specifics are in [CLAUDE.md](CLAUDE.md).

## Before you start

The repository documentation is the persistent source of truth. When resuming work read
[docs/PROGRESS.md](docs/PROGRESS.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) and the
relevant part of [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md). Read [DESIGN.md](DESIGN.md) before UI work
and [ARCHITECTURE.md](ARCHITECTURE.md) before structural work.

## Expectations

- Work autonomously towards the spec. Prefer a sensible default over a question.
- Never claim something was verified unless you ran it. Record what was not verified in PROGRESS.md.
- Keep scope tight: no feeds, ads, AI assistants, to-dos, accounts or telemetry (spec 6.9).
- Update the affected document in the same commit as the behaviour change.
