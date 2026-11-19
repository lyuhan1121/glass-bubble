# Durable debugging workflow

Before debugging or modifying this project, read `debug/issues.json` and `debug/STATUS.md`, then run `node debug/status.mjs`. These files are the durable project memory; do not rely on chat history.

- Give every reproducible issue a stable ECO ID. Record reproduction steps, source file and searchable anchor, intended fix, regression tests and the next unfinished step before changing code.
- Red = confirmed unresolved or verification failed. Yellow = pending, investigating, changed but unverified, or evidence invalidated. Green = implemented and all recorded regression tests passed for the current source hashes. Do not claim a yellow issue is fixed.
- Use VS Code JavaScript Debugger + WebAssembly DWARF for source breakpoints/F10/F11 and `debug/replay.mjs` with a recorded seed. Use Playwright traces for browser failures. Trace action replay is not Rust source stepping.
- Prefer the debug WASM for source stepping; performance measurements must use the release WASM. Never overwrite the release artifact with the debug artifact.
- Keep resolved issues and prior evidence. Do not remove earlier regression cases to make a later change pass. Update `debug/issues.json`, run `node debug/run.mjs` after fixes, and inspect red/yellow items before finishing.
- Run `node debug/status.mjs` after any source edit. It invalidates green evidence when tracked files change. Add new dependencies/affected files to an issue's `files` list if static-import discovery cannot find them.
- Do not claim exhaustive line coverage, a full ecosystem audit, native GPU FPS, or an interactive debugger session unless actually measured. Record remaining work honestly.
- Preserve the user's environment geometry and ecological rules unless that change was requested. Tooling, debug views and issue tracking belong outside the normal ecological user flow.

# Coding quality and specifications
Use the shared systematic-development and code-quality skills for meaningful changes. Check the files changed in the task; keep known repository-wide formatting debt separate from feature patches. The quality runner is C:/Users/USER/.agents/skills/code-quality/scripts/check.mjs. For cross-file features or ambiguous requirements, use the existing openspec directory with proposal/specs/design/tasks and strict validation. ECO issue tracking and debug/run.mjs remain the acceptance authority; static checks do not replace browser or Rust regressions. Do not rename external environment/API fields to satisfy an internal naming convention.
