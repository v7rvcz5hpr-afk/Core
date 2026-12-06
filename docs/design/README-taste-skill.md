# Taste Skill in CORE

The official Taste Skill is tracked as a Git submodule under
`.agents/skills/design-taste-frontend/upstream`.

After cloning CORE:
```bash
git submodule update --init --recursive
```

For agent environments that support the Skills CLI, the upstream official install/update command is:
```bash
npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```

This is a development-time agent skill, not a runtime website widget. See
`SKILL.md` and `docs/design/CORE-TasteSkill-brief.md`.
