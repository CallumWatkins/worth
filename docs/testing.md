# Testing

Run **`bun run test`** from the repository root for the frontend, tooling, and Rust app suites. Keep the `run` in the command. `bun test` invokes Bun's built-in runner and misses the Rust suite.

Install the [build prerequisites](../README.md#prerequisites) and run `bun install --frozen-lockfile`. Fetch release tags with `git fetch --tags` so the migration suite can build a released database.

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

`bun run test:frontend` runs both Vitest projects once. Use `bun run test:watch` during development. Vitest filters by file path, or by test name with `-t`. Cargo filters by test name.

```sh
bun run test:unit balance-smoothing
bun run test:unit history-navigation -t "repeated presses"
bun run test:nuxt window-snap
bun run test:rust dashboard
```

`bun run test:all` also runs the [releases worker](../workers/releases/README.md#tests) and opens the instrumented desktop app. The worker needs `rustup target add wasm32-unknown-unknown`. Its local Wrangler build can download build tools.

`bun run test`, `bun run test:all`, and `bun run coverage` let the other suites finish after a failure and return a non-zero exit code if any suite fails.

`bun run check:ci` adds linting, typechecking, and release checks to the app tests. `bun run check:all` only checks types and compilation.

## When tests run

[Pull request checks](ci.md) run for every PR, including drafts and branches in a stack. They run frontend and tooling tests on Linux, and Rust app tests on Linux and Windows. Only Windows runs the native window tests. Changes to the releases worker or its build inputs also trigger the worker suite.

Add the `e2e-tests` label to run [desktop journeys](#desktop) immediately and on subsequent commits while the label remains. Changes to the desktop tests or their configuration trigger a run automatically. Only an app version change requires Windows, Linux, and macOS to pass. See [desktop CI](ci.md#desktop-tests) for the path filter and manual runs.

Pushing a branch without a PR or tagging a release does not run these suites.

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

For a change that crosses layers, decide which failure each test should catch. For example, when adding a new way to edit a balance, check stored pennies and rejected writes in Rust, the user's choices and retry behaviour in Nuxt, and the complete journey on desktop if the integration itself introduces a risk.

Run the focused test first, then the relevant suites. Check that the runner found the new case and that it fails for the intended reason against the old behaviour. Avoid arbitrary delays, shared state, broad snapshots, or expectations calculated by the implementation under test. Investigate unexpected failures before changing assertions.

### Frontend

Use `test()` to declare tests. Choose a concise, descriptive name that communicates the behaviour being verified and the expected outcome. The name should make sense when read in isolation in a test report.

Use the Node environment for logic that needs no DOM or Nuxt auto-imports. In the Nuxt project, [Nuxt Test Utils](https://nuxt.com/docs/4.x/getting-started/testing) boots Worth's plugins with a simulated DOM. `tests/nuxt/setup.ts` replaces analytics and supplies the Tauri responses needed at startup. Keep feature responses local to each test. Simulated geometry only checks how code reacts to the supplied measurements.

Use `~/` imports for application code. The two discovery patterns live in `vitest.config.ts`. Keep them in sync with the test directories included by the Nuxt TypeScript projects and ESLint. A new test file should appear under exactly one project in the test output.

Frontend Vitest projects use `Europe/London` so summer dates can expose accidental UTC conversions.

For component tests, mount the real component, stub the generated commands, and check what the user sees. See the [account deletion tests](../tests/nuxt/delete-account.test.ts) for an example.

For forms that change cached data, use a fresh `QueryClient` for each test. The [snapshot creation tests](../tests/nuxt/add-snapshots.test.ts) show how to check what the next read returns after a failed save and a successful retry.

### Rust

Keep private Rust tests in the crate and declare `#[cfg(test)] mod tests;` in the implementation. Put the cases in a separate file so coverage excludes the tests themselves. For example, the planner in `imports/snapshots/mod.rs` uses [snapshots/tests.rs](../src-tauri/src/imports/snapshots/tests.rs), and `imports/snapshots/csv.rs` uses [snapshots/csv/tests.rs](../src-tauri/src/imports/snapshots/csv/tests.rs). Importing a source file into an integration test with `#[path]` also runs its own tests again.

Rust app tests use `db::test_pool().await` for in-memory SQLite with foreign keys and all migrations applied. Within `api/tests/`, reuse the account and snapshot fixtures in its `mod.rs`. Add a feature module to the corresponding `tests/mod.rs` when a suite grows.

For command logic, pass the pool and any date the result depends on into the function behind the Tauri command. For example, [the dashboard tests](../src-tauri/src/api/tests/dashboard.rs) supply a fixed `today` and verify daily totals from stored snapshots. Check rejected writes by reading the database afterwards.

Schema tests in `src-tauri/tests/` start with `common::in_memory_pool().await` and choose their own migrations. The release upgrade test requires a local stable tag and fails with a recovery step if none is available.

### Desktop

Reserve desktop tests for risks that cross layers, such as a saved balance surviving a restart. Use the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) and a graphical session. On headless Ubuntu, install `xvfb` and `dbus-daemon`, then use `xvfb-run -a dbus-run-session -- bun run test:e2e`.

`bun run test:e2e` builds the app and runs a separate Vitest configuration with WebdriverIO. It opens real windows. For quicker iteration, reuse the build with `bun run test:e2e:run -t "restart"`. Rebuild with `bun run build:e2e` whenever the app or build configuration changes.

Follow [the balance journeys](../tests/e2e/balances.test.ts). Call `createDesktop()` inside each test. Each call to the returned function launches a fresh process with that test's profile. Drive visible controls, wait for observable results, and use synthetic data. Keep IPC and SQLite real. The harness closes the session and removes the profile. On failure, look in `.cache/e2e/failures/` for a screenshot if the WebView was available.

The [Tauri overlay](../src-tauri/tauri.e2e.conf.json5) packages a separate Nuxt build with analytics and updates disabled. The `e2e` Cargo feature enables a loopback WebDriver only for a debug build with the test identifier, a generated run ID, and an explicit port. Keep `@wdio/tauri-service` and `tauri-plugin-wdio-webdriver` pinned together. Ordinary builds never need the driver.

## Reading coverage

- `bun run coverage:frontend` runs both frontend projects and writes `coverage/index.html`. V8 measures TypeScript and Vue files under `app/`, including unimported files. Generated code, declarations, and tooling are excluded.
- `bun run coverage:rust` prints a per-file report for the current platform. Add `--html` to generate `src-tauri/target/llvm-cov/html/index.html`. It includes the app and development binaries and excludes the separate test files.
- `bun run coverage` runs both. Desktop journeys and the releases worker have their own processes and contribute to neither report.

Only Rust coverage needs additional tools. Install them from the repository root with the pinned Rust toolchain.

```sh
rustup component add llvm-tools-preview
cargo install cargo-llvm-cov --version 0.9.4 --locked
```

PR job summaries show frontend and Linux Rust line coverage separately. Use the uncovered lines to find missing cases, especially around data loss, stale reads, or failed writes. A line can execute without any assertion checking its result. Compare like platforms and suites. There is no percentage gate.

When changing the setup, keep the Vitest coverage provider aligned with Vitest, the Cargo targets and features aligned between `test:rust` and `coverage:rust`, and the coverage tool version aligned with [CI](../.github/workflows/ci.yml).
