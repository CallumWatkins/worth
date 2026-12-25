# Testing

Run **`bun run test`** from the repository root for frontend, tooling, and Rust app tests. `bun test` skips Rust.

On first use, install the [prerequisites](../README.md#prerequisites), run `bun install --frozen-lockfile`, and fetch release tags with `git fetch --tags` for the database upgrade test.

## Choose a suite

| Behaviour | Where to add a test | Run |
| --- | --- | --- |
| TypeScript logic, generated validators, and utilities | `tests/unit/**/*.test.ts` | `bun run test:unit` |
| DOM behaviour, Nuxt composables, and Vue components | `tests/nuxt/**/*.test.ts` | `bun run test:nuxt` |
| Desktop journeys through Vue, Tauri IPC, and SQLite | `tests/e2e/**/*.test.ts` | `bun run test:e2e` |
| Repository tooling | `app/scripts/*.test.mjs` | `bun run test:scripts` |
| Rust domain rules and parsing | The module's `tests.rs` in `src-tauri/src/` | `bun run test:rust` |
| Commands and database queries | `src-tauri/src/api/tests/` or `src-tauri/src/db/tests/` | `bun run test:rust` |
| Database schema and upgrades | `src-tauri/tests/` | `bun run test:rust` |
| Release metadata and compiled worker routes | `workers/releases/src/` and `workers/releases/tests/` | `bun run test:releases-worker` |

Run both frontend suites with `bun run test:frontend` or `bun run test:watch`. To focus on one file or test, use a path and optional `-t` filter in Vitest, or a name in Rust.

```sh
bun run test:unit history-navigation -t "repeated presses"
bun run test:rust dashboard
```

`bun run test:all` adds the [releases worker](../workers/releases/README.md#tests) and opens the desktop app. Install the worker target with `rustup target add wasm32-unknown-unknown`.

`bun run test`, `bun run test:all`, and `bun run coverage` finish all requested suites and return a non-zero exit code if any fail.

## When tests run

[CI](ci.md) runs the app suites on every PR and requires [desktop tests](ci.md#desktop-tests) when the app version changes. Add the `e2e-tests` label to request a desktop run immediately and on subsequent commits while the label remains.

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

Use synthetic data and fixed dates. Never run tests against a personal or development database.

### Frontend

- Use `test()` with a name that describes the expected behaviour. Import app code with `~/`.
- Mount the real component and stub Tauri commands as in the [account deletion tests](../tests/nuxt/delete-account.test.ts).
- Give each test a fresh `QueryClient` when checking cached data. The [snapshot creation tests](../tests/nuxt/add-snapshots.test.ts) check what the next read returns after a failed save and retry.

### Rust

- Declare `#[cfg(test)] mod tests;` and put private tests in a separate [tests.rs](../src-tauri/src/imports/snapshots/csv/tests.rs) so coverage excludes them.
- Use `db::test_pool().await` for in-memory SQLite with all migrations applied. Reuse the [API fixtures](../src-tauri/src/api/tests/mod.rs) and pass a fixed `today` as in the [dashboard tests](../src-tauri/src/api/tests/dashboard.rs).
- For schema tests, start with `common::in_memory_pool().await` and apply the migrations you need.

### Desktop

Call `createDesktop()` inside each test for an isolated profile. Use the real app, IPC, and SQLite to check journeys such as [a balance surviving a restart](../tests/e2e/balances.test.ts).

`bun run test:e2e` builds the app and opens real windows. Reuse an unchanged build with `bun run test:e2e:run`. Check `.cache/e2e/failures/` for screenshots.

## Reading coverage

Run `bun run coverage` for both reports. Desktop and worker tests are excluded.

- `bun run coverage:frontend` writes `coverage/index.html`.
- `bun run coverage:rust` prints a summary. Add `--html` for `src-tauri/target/llvm-cov/html/index.html`.

Install the Rust coverage tools once from the repository root.

```sh
rustup component add llvm-tools-preview
cargo install cargo-llvm-cov --version 0.9.4 --locked
```
