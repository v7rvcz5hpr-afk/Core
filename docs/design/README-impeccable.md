# Impeccable in CORE

The official Impeccable skill by Paul Bakaus is included as a Git submodule at
`.agents/skills/impeccable/upstream`, with a CORE-specific discoverable skill wrapper at
`.agents/skills/impeccable/SKILL.md`.

After cloning CORE:
```bash
git submodule update --init --recursive
```

Read the wrapper first, then the full upstream skill at
`.agents/skills/impeccable/upstream/.agents/skills/impeccable/SKILL.md`.
See `docs/design/CORE-Impeccable-brief.md` for product-specific constraints.

Taste Skill and Impeccable are complementary: Taste helps create the visual direction;
Impeccable helps critique, audit, harden, and polish it.
