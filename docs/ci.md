# CI And Repository Rules

Worth uses GitHub Actions for pull request checks and GitHub repository rulesets for merge and release-tag protection.

## Required CI

All pull requests run `.github/workflows/ci.yml`, including drafts and PRs targeting another branch in a stack. The only required status check on `master` is the aggregate `ci-required` job from GitHub Actions.

The aggregate job depends on these checks:

| Job | Purpose |
| --- | --- |
| `changes` | Detect changes to the releases worker and desktop test setup. |
| `migrations` | Reject changes to migrations frozen by a stable release tag. |
| `ts-test` | Run frontend tests with V8 coverage and tooling tests including the migration checker. |
| `ts-lint` | Run strict TypeScript/Vue ESLint. |
| `ts-typecheck` | Run Nuxt typecheck. |
| `rust-fmt` | Check Rust app formatting. |
| `rust-check` | Run locked Rust app `cargo check`. |
| `rust-clippy` | Run locked Rust app Clippy with warnings denied. |
| `rust-test` | Run locked Rust app tests with LLVM coverage on Linux and native window tests as part of the Windows suite. |
| `versions` | Check source version sync and compare the app version with the PR base. |
| `desktop-required` | Run the desktop journeys on all three platforms when the app version changes. |
| `contracts` | Regenerate committed contracts and fail on drift. |
| `licenses` | Run release-target license policy checks. |
| `releases-worker-*` | Run releases worker Cargo checks and compiled-route tests when releases worker paths changed. |

Local app CI simulation:

```sh
bun install --frozen-lockfile
bun run check:ci
```

The local `check:ci` script covers the app and release checks on the current platform. Run desktop tests separately with `bun run test:e2e`. See [Testing](testing.md) for individual suites. CI checks the releases worker when the worker, its workflows, or shared dependency and toolchain files change.

The frontend and Linux Rust jobs each run the suite once with coverage and publish a line summary in GitHub Actions. A failing test or missing report fails its job. See [Reading coverage](testing.md#reading-coverage) for scope and local reports.

## Desktop tests

The [desktop workflow](../.github/workflows/desktop-tests.yml) builds the instrumented app and drives the same journeys on Windows, Linux with a virtual display, and macOS.

| Trigger | Effect on `ci-required` |
| --- | --- |
| The `version` in `package.json` differs from the PR base | All three platforms must pass, regardless of labels. |
| The PR changes `tests/e2e/` or a file in the [desktop path filter](../.github/workflows/ci.yml) | Run for feedback. |
| Someone adds the `e2e-tests` label | Run immediately and on subsequent commits while the label remains. |
| Someone starts **Desktop tests** manually in GitHub Actions | Run for feedback on the selected ref. |

Other PRs skip the desktop suite. Only the version change makes `ci-required` wait for the results. For failed journeys, GitHub retains any WebView screenshots for seven days.

## Released migrations

A migration becomes immutable when it is included in a stable `v*.*.*` tag. The migration check compares `HEAD` with the highest stable tag, rejecting changes, deletions, and renames of migration files present in that tag. Migrations added after the tag remain editable until the next stable tag is created.

The release workflow excludes the tag currently being validated and compares against the preceding stable tag. If a release attempt is abandoned, delete its tag before changing a migration it introduced.

Git normalizes repository text files to LF through `.gitattributes`. Migration files have an explicit LF rule because SQLx hashes their exact bytes. Rust tests execute the current migration chain against an empty SQLite database and upgrade a database built from the latest stable tag.

## `master` Ruleset

Ruleset name: `Protect master`.

Target:

| Setting | Value |
| --- | --- |
| Target type | Branch |
| Include | `~DEFAULT_BRANCH` |
| Enforcement | Active |

Bypass actors:

| Actor | Mode |
| --- | --- |
| Repository owner | Pull request bypass |

Rules:

| Rule | Setting |
| --- | --- |
| Require pull request | Enabled |
| Required approving reviews | `0` |
| Required status checks | `ci-required` |
| Status check source | GitHub Actions |
| Require branch up to date | Enabled |
| Block non-fast-forward updates | Enabled |

Merge authority is handled by repository permissions: only the repository owner should have merge permission.

## Release Tag Ruleset

Ruleset name: `Protect release tags`.

Target:

| Setting | Value |
| --- | --- |
| Target type | Tag |
| Include | `refs/tags/v*.*.*` |
| Enforcement | Active |

Bypass actors:

| Actor | Mode |
| --- | --- |
| Repository owner | Always |

Rules:

| Rule | Setting |
| --- | --- |
| Restrict creations | Enabled |
| Restrict updates | Enabled |
| Restrict deletions | Enabled |
| Block non-fast-forward updates | Enabled |

The tag ruleset protects release tag refs. It does not replace `.github/workflows/release.yml`, which still validates SemVer format, signed annotated tag verification, source version sync, tag containment in `master`, duplicate release state, and native package builds.
