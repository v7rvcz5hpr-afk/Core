# CORE — Taste Skill design brief

## Product and audience
CORE is Dylan's personal training and coaching workspace for FORGE (strength) and SILLAGE (running/endurance). It is a real, data-connected coaching product, not a public marketing landing page.

## Outcome
Make CORE feel like one coherent, premium, mobile-first product. Remove visual seams between the main shell and the full-page FORGE/SILLAGE routes. Use one shared design system, consistent typography, spacing, navigation, interaction states and accessible controls.

## Existing constraints to preserve
- Main navigation: Aujourd’hui, Entraînement, Coach, Progression, Profil.
- FORGE and SILLAGE are full-page routes on the CORE domain, not embedded in an iframe.
- Keep existing Supabase authentication and protected data access.
- Show only verified/imported activity and Garmin data. Never invent numbers, readiness values or workouts.
- Preserve the existing modules and their historic storage until a documented, backed-up migration is completed.
- Keep the interface simple, legible and uncluttered on iPhone, with a premium dark base and restrained gold accent; avoid unnecessary gradients, glass effects, cards and decorative motion.
- Use real CORE screens and data in product UI. Do not replace the app with a generic dashboard mockup.
- Respect reduced-motion, keyboard access, safe-area insets and touch targets.

## Taste Skill application
Classify CORE as software/product UI and follow the upstream Taste Skill's applicable software rules. Use its planning, design-system, responsive and browser-check workflow. Apply the parts that improve this existing app; do not blindly rebuild from its static starter or remove working functionality to satisfy a visual pattern.

## Validation before shipping
- Confirm main navigation and full-page module routes work.
- Check responsive widths including 390px mobile and desktop.
- Check that no iframe or nested duplicate navigation remains.
- Check auth, loading/error/empty states and real data rendering.
- Run the upstream Taste Skill checker when its Node/Chrome prerequisites are available; report any checks that could not run.
- Keep changes on a review branch. Do not merge or deploy until the preview is verified.
