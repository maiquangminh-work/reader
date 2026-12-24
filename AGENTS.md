# Amore workspace instructions

Every session in this repository runs under `/poteto-mode` at `C:\Users\MinhMQ\.gemini\config\plugins\pstack\skills\poteto-mode\SKILL.md`. On Antigravity, also follow `C:\Users\MinhMQ\.gemini\config\plugins\pstack\skills\poteto-mode\references\agy-tools.md`.

## Non-negotiables

- Restate the user goal and the smallest change that meets it before acting.
- Name core data shapes before writing logic, and apply `architect` across module boundaries.
- Match each task to its playbook under `poteto-mode/playbooks/` and keep the checklist in `.audit/<task-slug>.todo.md` when working on multi-step changes.
- Write zero narration or banner comments in source files. Leave only license headers, public API contracts, or verified external platform rules.
- Run `deslop` and `no-comments` before shipping changes to `main`.
- Verify against the real running artifact (`npm run typecheck`, `npm run build`, and headless browser DOM or screenshot checks for UI work) before reporting success.
- Apply `unslop` to every reply, commit message, and doc. Use short declarative sentences without em dashes, decorative emojis, or mid-sentence connector colons.
- Never commit `.env`, `.env.local`, or secret keys.
- Preserve existing storage compatibility for IndexedDB (`personal-hub-db`, `doclens-workspace-db`), `localStorage` keys, JSON backups, and Supabase RLS (`'shared'` maps to Sophie and `'private'` maps to Lawrence).
