# CORE — Impeccable design brief

## Product mode
CORE is a private, authenticated coaching workspace for FORGE strength training and SILLAGE running/endurance. It is an operational product UI, not a public brand campaign or generic SaaS landing page.

## User and product goal
The primary user needs to understand today's readiness and plan, navigate training modules, record a check-in, review progress, and manage profile settings. The interface should be immediately legible and usable on iPhone during a busy, variable schedule.

## Established design direction
- Premium, restrained dark interface with warm gold accents.
- Clean hierarchy, compact but breathable spacing, low clutter, clear labels.
- Consistent typography, tokens, navigation, controls, and feedback across CORE, FORGE, and SILLAGE.
- Avoid excessive cards, nested cards, gratuitous gradients, generic AI-dashboard layouts, decorative icon tiles, and motion without purpose.
- Keep content concise and functional; French is the product language.

## Architecture and data constraints
- Main navigation: Aujourd’hui, Entraînement, Coach, Progression, Profil.
- FORGE and SILLAGE are full-page routes on the same CORE domain. Never embed them in iframes.
- Keep Supabase auth and protected APIs intact.
- Use only verified imported activity/Garmin records and actual user-entered check-ins. Empty or unavailable data must be labelled honestly.
- No fake sample metrics in production UI.
- Preserve historic module storage until backed up and migrated with an explicit plan.
- Do not change backend schemas, access policies, or credentials as part of a visual polish task.

## Impeccable workflow
1. Read the upstream Impeccable skill and its relevant command/playbook references.
2. Identify the actual page/flow and inspect the current implementation.
3. Shape the UX and design changes before broad rewrites.
4. Implement a focused improvement consistent with the established design direction.
5. Inspect the rendered page at mobile and desktop breakpoints; correct issues found.
6. Run available build, accessibility, responsive, and Impeccable detector checks; state what could not be run.
7. Keep changes in a review branch and wait for a verified preview before merging/deploying.

## Definition of done
- Navigation and route behavior remain correct.
- Mobile and desktop layouts are usable, with no overflow or overlapping fixed controls.
- Loading, error, empty, and signed-out states are understandable.
- Real data is preserved; no fabricated numbers or sync claims.
- The result is visually inspected, and test/build limitations are reported.
