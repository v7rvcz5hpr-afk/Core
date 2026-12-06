---
name: design-taste-frontend
description: Apply Taste Skill's frontend design, redesign and browser-review workflow to the CORE website. Use when building, redesigning, restyling, polishing or auditing CORE pages and components.
---

# Taste Skill for CORE

This project includes the official Taste Skill repository as a Git submodule at:
`upstream/`

## Required source

Before changing frontend design, read the full upstream skill:
`upstream/skills/taste-skill/SKILL.md`

Treat `upstream/skills/taste-skill/` as the skill root. Its references, scripts, assets and checker are part of the skill; do not copy only the main prompt or recreate its rules from memory.

If the submodule is not initialized, initialize it with:
`git submodule update --init --recursive`

Official upstream: https://github.com/Leonxlnx/taste-skill
Official install name: `design-taste-frontend`
Official CLI install/update: `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"`

## CORE design brief

Read `docs/design/CORE-TasteSkill-brief.md` before applying the skill to CORE.

Use Taste Skill to improve the real CORE interface, not to add a public “TasteSkill” button or a marketing page. Keep CORE's existing functionality, Supabase authentication, actual data, and the full-page FORGE/SILLAGE routes. Do not invent training metrics, replace working flows with mockups, or put modules inside iframes.

When reviewing the site, inspect real desktop and mobile layouts and fix the smallest set of concrete issues. Keep the existing stack and data architecture unless the user explicitly asks for a rebuild. Do not merge the PR or deploy without a successful build and user-visible preview.

## Pairing with Impeccable

Impeccable is installed in this repository at `.agents/skills/impeccable/`. For a frontend task, use Taste Skill for visual exploration and implementation, then use Impeccable for critique, audit, hardening, and final polish. Read `.agents/skills/impeccable/SKILL.md` and its official upstream skill before invoking its workflow. Follow `docs/design/CORE-Impeccable-brief.md` as the shared CORE product constraint.
