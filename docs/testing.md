# Testing

Run **`bun run test`** from the repository root for the app. Keep the `run` in the command. `bun test` invokes Bun's built-in runner and misses the Rust suite.

Install dependencies with `bun install --frozen-lockfile` and fetch release tags with `git fetch --tags` so the migration suite can build a released database.

## Choose a suite

| Behaviour | Where to add a test | Run |
| --- | --- | --- |
| TypeScript logic, generated validators, and utilities | `tests/unit/**/*.test.ts` | `bun run test:unit` |
| DOM behaviour, Nuxt composables, and Vue components | `tests/nuxt/**/*.test.ts` | `bun run test:nuxt` |
| Repository tooling | `app/scripts/*.test.mjs` | `bun run test:scripts` |
| Rust domain rules and parsing | A `#[cfg(test)]` module beside the implementation in `src-tauri/src/` | `bun run test:rust` |
| Commands and database queries | `src-tauri/src/api/tests/` or `src-tauri/src/db/tests/` | `bun run test:rust` |
| Database schema and upgrades | `src-tauri/tests/` | `bun run test:rust` |
| Release metadata and compiled worker routes | `workers/releases/src/` and `workers/releases/tests/` | `bun run test:releases-worker` |

`bun run test:frontend` runs both Vitest projects once. Use `bun run test:watch` during development. Vitest filters by file path, or by test name with `-t`. Cargo filters by test name.

```sh
bun run test:unit balance-smoothing
bun run test:unit history-navigation -t "repeated presses"
bun run test:nuxt window-snap
bun run test:rust dashboard
```

`bun run test:all` includes the [releases worker](../workers/releases/README.md#tests), which needs `rustup target add wasm32-unknown-unknown`. Its local Wrangler build can download build tools.

`bun run check:ci` adds linting, typechecking, and release checks to the app tests. `bun run check:all` only checks types and compilation. [PR checks](ci.md) exercise both Linux and Windows. Native window tests only run on Windows.

## What makes a good test

1. Tests should assert something meaningful. Be able to describe a plausible bug that each test would catch. Avoid assertions that would pass even if the behaviour were broken.
2. Tests should verify observable behaviour. Avoid coupling tests to implementation details. Refactoring code without changing its behaviour should leave tests passing.
3. Expected results should be derived independently. Use requirements, known examples or established invariants. Never reproduce the implementation's logic to calculate the expected result or assume the current output is correct.
4. Every test should add value. Review existing tests before adding new ones. Prioritise meaningful scenarios, boundary conditions and failure cases. Avoid redundant tests written solely to increase coverage.
5. Tests should be appropriately scoped. Choose the simplest test that can reliably detect the intended failure. Avoid mocking the behaviour or interactions that the test is supposed to verify.
6. Tests should be focused and easy to understand. Each test should cover one logical scenario, have a descriptive name and make its setup, action and expected outcome obvious. Failures should clearly explain what went wrong.
7. Tests should be independent and repeatable. Avoid dependencies on execution order, shared mutable state, uncontrolled randomness or arbitrary delays. Clean up any state you create.
8. Verify that tests can actually fail. Run the tests you write. For regression tests, confirm wherever possible that they fail for the expected reason before the fix and pass afterwards.
9. Never compromise a test to make it pass. Investigate failures before changing expectations. Do not weaken assertions, skip tests or blindly update snapshots to accommodate incorrect behaviour.

## Adding a test

Choose the smallest suite that can reproduce the failure. Read the [domain rules](architecture/domain-model.md) and nearby tests first. Name the behaviour, give it a small concrete example, and derive the expected result independently. For a regression, reproduce the failure before making the fix.

Use synthetic data, fixed dates, and a fresh database for each scenario. Never run tests against a personal or development database. Check the resulting records or user-visible state and verify what remains unchanged after an error.

### Frontend

Use `test()` to declare tests. Choose a concise, descriptive name that communicates the behaviour being verified and the expected outcome. The name should make sense when read in isolation in a test report.

Use the Node environment for logic that needs no DOM or Nuxt auto-imports. In the Nuxt project, [Nuxt Test Utils](https://nuxt.com/docs/4.x/getting-started/testing) boots Worth's plugins with a simulated DOM. `tests/nuxt/setup.ts` replaces analytics and supplies the Tauri responses needed at startup. Keep feature responses local to each test. Simulated geometry only checks how code reacts to the supplied measurements.

Use `~/` imports for application code. The two discovery patterns live in `vitest.config.ts`. Keep them in sync with the test directories included by the Nuxt TypeScript projects and ESLint. A new test file should appear under exactly one project in the test output.

Vitest uses `Europe/London` so summer dates can expose accidental UTC conversions.

For component tests, mount the real component, stub the generated commands, and check what the user sees. See the [account deletion tests](../tests/nuxt/delete-account.test.ts) for an example.

For forms that change cached data, use a fresh `QueryClient` for each test. The [snapshot creation tests](../tests/nuxt/add-snapshots.test.ts) show how to check what the next read returns after a failed save and a successful retry.

### Rust

Rust app tests use `db::test_pool().await` for in-memory SQLite with foreign keys and all migrations applied. Reuse account and snapshot fixtures from `api/tests/mod.rs`. Add a feature module to the corresponding `tests/mod.rs` when a suite grows. Keep tests that need private code inside the crate. Importing a source file into an integration test with `#[path]` also runs its own tests again.

For command logic, pass the pool and any date the result depends on into the function behind the Tauri command. For example, [the dashboard tests](../src-tauri/src/api/tests/dashboard.rs) supply a fixed `today` and verify daily totals from stored snapshots. Check rejected writes by reading the database afterwards.

Schema tests in `src-tauri/tests/` start with `common::in_memory_pool().await` and choose their own migrations. The release upgrade test requires a local stable tag and fails with a recovery step if none is available.
