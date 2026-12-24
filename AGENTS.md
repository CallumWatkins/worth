## Worth — agent guide

Worth is a balance tracking desktop app built with **Tauri 2 (Rust)** + **Nuxt 4 (Vue 3, TypeScript)**.

### App scope

- Designed to track a **daily balance** for each account, entered manually by the user
- A **missing day** means the balance is unchanged since the previous stored value
- All data is stored **locally only** (not saved in the cloud)

### Development principles

- Understand the problem and current behaviour before editing. Prefer the smallest change that fully addresses the problem.
- Find comparable implementations in the repository and follow their conventions for naming, structure, abstractions, and error handling.
- Keep changes focused. Avoid unrelated refactoring, formatting, and cleanup. Introduce abstractions only when they benefit the current implementation.
- Weigh edge cases by likelihood and impact. Avoid adding significant complexity for rare cases that existing behaviour already handles acceptably.
- Review the final diff for correctness, simplicity, and consistency with the rest of the repository before presenting it to the user.

### User-facing copy

- Use British English (`en-GB`).
- Use the Oxford comma before the final “and” or “or” in lists of three or more items.
- Use sentence case for headings, labels, buttons, and menu items.
- Keep copy accurate, concise, clear, and purposeful. Prefer plain language and active voice.
- Avoid unnecessary or repetitive copy. Use supporting text where it helps users understand a feature, make a decision, or complete a task.
- Maintain a calm, friendly, and professional tone. Avoid marketing language, exaggerated enthusiasm, and forced personality.
- Use consistent terminology throughout the application. Check the [formal terminology](README.md#terminology) and existing copy before introducing new terms.
- Prefer specific, action-oriented button labels. Use familiar, conventional labels where the outcome is clear from context.
- Explain what went wrong and suggest a recovery step where useful. Avoid blaming the user or exposing unnecessary technical details.
- Make the consequences of destructive actions clear.
- Avoid making judgements about the user's financial position or behaviour.

### Git workflow

#### Review and approval

- Before committing, give the user a chance to review the changes and proposed commit message. Wait for explicit approval to commit.
- Before opening a pull request (including a draft), present the changes, proposed title, and body for review. Wait for explicit approval to create the PR. Commit approval alone does not authorise PR creation.
- Open pull requests as ready for review by default. Use a draft if the user requests one or the work is incomplete when the PR is created.
- If the changes differ materially from what the user approved, present them again and wait for fresh approval.

#### Branches

- Use `<type>/<short-kebab-case-description>`, such as `feat/account-grouping` or `fix/keyboard-navigation`. Use `release/<version>` for releases.
- Choose a type that matches the purpose of the branch, such as `feat`, `fix`, `refactor`, `docs`, `chore`, `test`, or `ci`. Never use the `codex/` prefix.

#### Commit subjects and pull request titles

- Use `type(scope): description`, for example `fix(charts): preserve keyboard focus when switching ranges`.
- Choose a concise scope for the affected feature or subsystem. Reuse an existing scope from the Git history where appropriate.
- Describe the purpose of the change in the imperative mood. Start the description with a lowercase letter and omit the trailing full stop.

#### Pull request bodies

- Keep the body very short and easy to understand. Prefer imperative bullet points describing features, fixes, or changes in behaviour.
- Describe the net changes relative to the target branch. Omit fixes for issues introduced and resolved within the same PR.
- Omit descriptions of unchanged behaviour.
- Include implementation details only when they affect how another system behaves or when the main change is a refactor.
- Omit boilerplate, redundant headings, restatements of the title, checklists, and local test summaries.

### Tech stack

- **Frontend**: Nuxt 4, Nuxt UI 4, TailwindCSS 4, TypeScript, TanStack Vue Query, ECharts
- **Desktop**: Tauri 2 (`@tauri-apps/api`, `@tauri-apps/cli`)
- **Backend**: Rust 2024, `tokio`, `sqlx` (SQLite)
- **Type sharing**:
  - `specta` / `tauri-specta` generates `app/generated/bindings.ts` via `src-tauri/src/bin/export_bindings.rs`
  - `schemars` / `garde` generates `app/generated/schemas/*.schema.json` via `src-tauri/src/bin/export_schemas.rs`
  - `json-schema-to-zod` generates `app/generated/zod/*.ts` via `app/scripts/generate-zod.mjs`

### Repo layout (high level)

- **`app/`**: Nuxt app (pages/components/composables/plugins)
- **`nuxt.config.ts`**: Nuxt config (SSR off; static `nuxt generate` output)
- **`src-tauri/`**: Tauri/Rust app + config
  - **`src-tauri/src/api/`**: Tauri commands + DTOs (`#[tauri::command]`)
  - **`src-tauri/src/db/`**: Rust DB helpers/queries
  - **`src-tauri/db/`**: SQL migrations + seed scripts
  - **`src-tauri/src/bin/db.rs`**: DB dev CLI (seed/backup/restore/clear)
  - **`src-tauri/src/bin/export_bindings.rs`**: exports TS bindings

### Documentation

- Start with [`docs/README.md`](docs/README.md) and read the relevant document before changing a documented subsystem.

### Common commands

```sh
# install dependencies (repo enforces bun)
bun install

# desktop dev (Nuxt dev server + Tauri)
bun run tauri:dev

# build desktop bundle
bun run tauri:build

# typecheck
bun run check:<ts|rust|all>

# run app tests
bun run test

# lint and format
bun run lint:<ts|rust|all>[:fix]

# database operations
bun run db <backup|restore|seed|clear|clean|help>

# export Rust contract types to app/generated/*.ts
bun run contracts:gen
```

- **Prereqs**: install the OS toolchain per [Tauri prerequisites](https://tauri.app/start/prerequisites).
- **Node version**: `.nvmrc` (currently 24); Bun is the supported package manager (`package.json` preinstall guard).
- **Tests**: read [Testing](docs/testing.md) before adding or changing tests. Include focused coverage for changed behaviour.

Problems running `cargo` commands ("rustup could not choose a version of cargo to run, because one wasn't specified explicitly, and no default is configured")? Try this:
- Set `CARGO_HOME = %USERPROFILE%\.cargo`
- Set `RUSTUP_HOME = %USERPROFILE%\.rustup`
- Add `%USERPROFILE%\.cargo\bin` to PATH prefix

### Dependency pinning

- Default to pinning dependencies to the major version only.
- Tauri and its frontend counterparts must be pinned to the same minor version.
- Tauri plugins must be pinned to the same exact version across Rust and frontend packages.

### Database (SQLite)

- **Engine**: SQLite via `sqlx`.
- **DB file location (runtime)**: `AppLocalData/db/worth.sqlite` (on Windows this is under `%LOCALAPPDATA%/<bundle id>/db/`).
- **Migrations**: `src-tauri/db/migrations` (run on app startup in `src-tauri/src/lib.rs`).
- **Migration compatibility**: Only released migrations are immutable, enforced by CI's `Released migrations` check. Before release (e.g. within a PR), prefer a single consolidated migration instead of adding follow-up migrations when iterating.
- **Seed/backup/restore CLI** (operates on the same app-local DB, `bun run db --help`)

#### DB operations + models

- **Database queries**: `src-tauri/src/db/mod.rs`
- **Models returned from queries**: `src-tauri/src/db/mod.rs` (query/aggregate/join result structs)
- **Database table models**: `src-tauri/src/db/rows.rs` (every table must have an up-to-date `sqlx::FromRow` model here)
- **API response models (DTOs)**: `src-tauri/src/api/mod.rs` (types returned over IPC; map DB models to DTOs)

- **Frontend API wrapper**: `app/composables/useApi.ts` wraps commands from `bindings.ts` and automatically unwraps `Result<T, ApiError>` to `T`.

### Code conventions

- Avoid writing helper functions that are only used once; prefer to inline the code (including in Vue templates, where appropriate).
- TanStack Query must be used for all data fetching.
- In Rust, prefer iterators over loops.
- In Vue, prefer existing Nuxt UI components over custom elements (where possible). View the available components and a link to their docs at https://ui.nuxt.com/llms.txt.
- Preserve compatibility with data created by released versions of Worth. There is no need to maintain compatibility with unreleased changes or development data.
- Avoid compatibility markers or schema versions for artifacts where the producer and consumer ship together.
