# SecuLayer
Educational demo of prompt injection and a layered defense for agentic AI: five toy apps
(support chat, inbox assistant, page summarizer, HelpDesk, PDF assistant) show an attack with and
without SecuLayer.

## Commands
- ./run.sh (replay mode, http://127.0.0.1:8765) · ./run.sh --live
- make setup · make check · make e2e · make eval · make record · make replay-check · make dev · make types
- uv run seculayer doctor

## Conventions
- src/seculayer is the reusable library: it never imports seculayer_demo, fastapi or openai (tests/test_architecture.py).
- Colours, fonts, radii, shadows, durations and spacing come only from web/src/styles/tokens.css: no raw colour values, font-family declarations or default Tailwind palette classes (web/tests/design-tokens.test.ts). SVG art uses currentColor or var(--color-*).
- The UI is dark and terminal-styled: phosphor green means secured (SecuLayer), red means hijacked or injected, amber means outside content. Keep WCAG AA contrast, a visible focus ring, and every animation off under prefers-reduced-motion.
- UI copy: plain language, sentence case, glossary terms wrapped in <Term>, every rate with its denominator.
- Fake data uses .example domains only. The only network calls are to the OpenAI API (live, record, eval-live) and the pinned classifier download; tests block everything else.
- Never print, log or record OPENAI_API_KEY. Recordings change only through make record / make eval-live.
- Tests check behaviour. Don't weaken, skip or delete a test to make it pass, and don't special-case test inputs.
- Everything heavy stays on the external drive, where the repository lives: .claude/settings.json and the Makefile point the uv, npm and Playwright caches at .cache/ inside the repository. Never install into ~/.cache or ~/.npm.
- The OpenAI key is on a free tier: no API calls in tests or development (use recordings or FakeModel). Only make record and make eval-live call the API, within SECULAYER_TOKEN_BUDGET.
- Keep the laptop responsive: one Playwright worker, at most two Vitest threads, and the full e2e suite only at the end of a milestone.
- Commit at the end of each piece of work with a clear summary message.
