# Worth Releases Worker

Cloudflare Worker for `https://releases.useworth.app`.

## Routes

- `GET /health`
- `GET /v1/update/stable/:target/:arch/:currentVersion`
- `GET /v1/stable.json`
- `GET|HEAD /v1/download/:version/:filename`

## Local Development

```sh
bunx wrangler dev --cwd workers/releases
```

## Tests

```sh
bun run test:releases-worker
```

Run from the repository root with the `wasm32-unknown-unknown` Rust target installed.
The command runs the worker's Rust tests, performs a Wrangler deployment dry run,
and exercises the compiled Wasm routes through Wrangler's local test harness.

## Deployment

Deployment is handled by the `deploy-releases-worker` GitHub Actions workflow when changes are merged into the master branch.

Required Cloudflare API token (`CLOUDFLARE_API_TOKEN`) permissions:
- Account / Workers Scripts Write
- Account / Account Settings Read
- Zone / Workers Routes Write

Required GitHub token (`RELEASES_WORKER_GITHUB_TOKEN`) permissions:
- Repository / Contents Read
