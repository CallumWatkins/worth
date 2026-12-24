# Testing

Run **`bun run test`** from the repository root for the app. Keep the `run` in the command. `bun test` invokes Bun's built-in runner and misses the Rust suite.

Install dependencies with `bun install --frozen-lockfile` and fetch release tags with `git fetch --tags` so the migration suite can build a released database.

## Choose a suite

| Behaviour | Where to add a test | Run |
| --- | --- | --- |
| Frontend logic and repository scripts | `app/scripts/*.test.mjs` | `bun run test:scripts` |
| Rust domain rules, commands, and queries | A `#[cfg(test)]` module beside the implementation in `src-tauri/src/` | `bun run test:rust` |
| Database schema and upgrades | `src-tauri/tests/` | `bun run test:rust` |
| Release metadata and compiled worker routes | `workers/releases/src/` and `workers/releases/tests/` | `bun run test:releases-worker` |

Pass part of a test name to Cargo for a focused run, for example `bun run test:rust dashboard`.

`bun run test:all` includes the [releases worker](../workers/releases/README.md#tests), which needs `rustup target add wasm32-unknown-unknown`. Its local Wrangler build can download build tools.

`bun run check:ci` adds linting, typechecking, and release checks to the app tests. `bun run check:all` only checks types and compilation. [PR checks](ci.md) exercise both Linux and Windows. Native window tests only run on Windows.

## Adding a test

Choose the smallest suite that can reproduce the failure. Read the [domain rules](architecture/domain-model.md) and nearby tests first. Name the behaviour, give it a small concrete example, and derive the expected result independently. For a regression, reproduce the failure before making the fix.

Use synthetic data, fixed dates, and a fresh database for each scenario. Never run tests against a personal or development database. Check the resulting records or user-visible state and verify what remains unchanged after an error.
