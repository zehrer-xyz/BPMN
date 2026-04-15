# BPMN Fork Editor

Local-first BPMN editor built as a thin product shell around a forked `bpmn-js`.

## Structure

- `third_party/bpmn-js`: upstream-derived BPMN editor fork base
- `packages/app-shell`: React + Material UI Chrome-local app shell
- `packages/extensions-core`: product-side extension contracts

## Development

```bash
npm install
npm run dev
```

## Build for `file://`

```bash
npm run build
```

Then open `packages/app-shell/dist/index.html` directly in Google Chrome.

The app is intentionally built with relative asset paths and avoids secure-origin-only APIs so it can run from `file://`.

## Upstream Sync Workflow

`third_party/bpmn-js` is kept as a thin upstream-derived dependency. Keep product features in `packages/*` unless an upstream extension point is missing.

Suggested sync flow:

```bash
cd third_party/bpmn-js
git fetch origin
git checkout main
git pull --ff-only origin main
```

After updating the upstream editor:

```bash
cd /path/to/repo
npm install
npm run test
npm run build
```

## Current Scope

- Standard BPMN XML import/export
- JSON snapshot import/export
- SVG and PNG export
- Best-effort recovery storage for `file://`
- Vendor-neutral BPMN only, no Camunda-specific extensions in v1
