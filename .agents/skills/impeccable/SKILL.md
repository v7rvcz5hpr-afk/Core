---
name: impeccable
description: Use Impeccable's official frontend design workflow to design, redesign, critique, audit, polish, simplify, harden, animate, and verify CORE's product UI. Use for CORE pages, FORGE/SILLAGE screens, navigation, responsive behavior, accessibility, UX copy, and design-system work.
---

# Impeccable for CORE

This project vendors the official Impeccable repository as a pinned Git submodule:
`upstream/`

## Source of truth

Before using this skill, read the complete official skill:
`upstream/.agents/skills/impeccable/SKILL.md`

The official skill's references, scripts, agents, and assets live in:
`upstream/.agents/skills/impeccable/`

Treat that directory as the official skill base. Do not copy a shortened prompt in place of its full instructions. The submodule is pinned to a specific upstream commit for reproducible behavior; update it deliberately and review changes.

Official project: https://github.com/pbakaus/impeccable
Official site and docs: https://impeccable.style/
Upstream version at integration: 4.13.1

## CORE-specific design brief

Read `docs/design/CORE-Impeccable-brief.md` before making product UI changes.

## How to pair with Taste Skill

- Use Taste Skill (`design-taste-frontend`) to explore and create the visual direction and frontend implementation.
- Use Impeccable to critique, audit, harden, and polish the resulting interface.
- Prefer the official Impeccable workflow and its commands/reference files over invented equivalents. For Codex, invoke the skill through its supported skill interface (for example `$impeccable`) and use the exact command syntax in the upstream skill.

## CORE guardrails

- Treat CORE as an authenticated personal training product, not a marketing landing page.
- Preserve the shared CORE navigation: Aujourd’hui, Entraînement, Coach, Progression, Profil.
- FORGE and SILLAGE must remain full-page routes on the CORE domain, not embedded in iframes or duplicate nested shells.
- Preserve Supabase authentication, access controls, real activity/Garmin data, and existing workout flows.
- Never fabricate metrics, readiness, sessions, or sync status.
- Do not delete historical module storage or migrate data without a verified backup and explicit migration plan.
- Design mobile-first for iPhone, with clear hierarchy, readable contrast, accessible touch targets, safe-area handling, reduced-motion support, and robust loading/error/empty states.
- Maintain CORE's restrained premium dark/gold visual identity; avoid needless nested cards, decorative gradients, clutter, and animation that harms clarity.
- Review actual rendered pages at mobile and desktop sizes. Do not claim a visual audit passed without inspecting a rendered result.
- Keep work on the review branch. Do not merge or deploy until the build and preview are verified.
