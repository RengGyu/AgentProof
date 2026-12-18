# UI capture: 7 app screens at 390×844

These steps capture the same seven screens for any UI variant of DiffEvidence. The capture signs in nowhere, makes no network calls and triggers no analysis.

## How it works

- `mobile/capture/` is a screenshot harness. It is not part of the app build, because `mobile/index.html` stays the app entry.
  - `index.html` + `capture.tsx` render the app's own components inside `.native-shell`. They load the app's three stylesheets: `globals.css`, `reading-workspace.css` and `mobile/src/style.css`.
  - The signed-in screens use `PublicGitHubDashboard` with an **in-memory mock `WorkspaceClient`** (`inPlacePrReports: true`, the same mode the native app uses). It answers these routes from fixtures:
    - `/api/dashboard/session`
    - `/api/dashboard/repositories` (3 repos: public, private, and one with analysis off)
    - `/api/dashboard/pull-requests` (5 PRs)
    - `/api/dashboard/reports` (list, `scope=history`, `?id=`)
    - `/api/dashboard/activity` (4 events)
    - `PATCH /api/tenants/repositories`

    Every other path returns a 404 JSON response. The opened report's body is the fictional store-review sample (`getStoreReviewSample`, English).
  - The Settings screen gets the native push row through `deviceSettings`. If the variant's `mobile/src/MobileApp.tsx` exports `NativePushSetting`, the harness renders that component; otherwise it renders the base commit's markup.
  - `vite.capture.config.ts` is the app's `mobile/vite.config.ts` plus an alias that maps `crypto`/`node:crypto` to `crypto-stub.ts`. A shared module imports Node crypto for server signing, and Vite dev cannot tree-shake it. No captured screen calls it.
- Screens: `?screen=welcome` (the welcome `MobileEntry` shows: `WorkspaceSignIn`), `?screen=privacy` (`PrivacyPolicy`, English), `?screen=dashboard` (everything else, reached by clicking).
- More screens and switches: `?screen=deletion` (`AccountDeletionPanel` in the web page layout, status `ready`), `&lang=ko|en` (stores the app language before the first render), `&onboarding=error` (Add repositories fails, showing the error banner). Without `onboarding=error`, Add repositories lists one public and one private repository, so the paid-connect confirmation and the private consent dialog can be opened.

## Set up a variant

The harness files must sit in the variant's tree at `mobile/capture/`. For a branch that lacks them, copy all four files from this branch (run inside any checkout of this repo):

```bash
mkdir -p <variant-tree>/mobile/capture
for f in index.html capture.tsx vite.capture.config.ts crypto-stub.ts; do git show claude/ui-variant-claude-3789fd:mobile/capture/$f > <variant-tree>/mobile/capture/$f; done
```

Dependencies: run `pnpm install --frozen-lockfile` in the variant root and in `mobile/`. For a plain export with the same lockfile, symlink `node_modules` and `mobile/node_modules` from an installed worktree instead.

For a "before" tree at a commit, without adding a git worktree:

```bash
B=/path/to/scratch/before; mkdir -p $B
git archive <commit> | tar -x -C $B
ln -s <installed-worktree>/node_modules $B/node_modules
ln -s <installed-worktree>/mobile/node_modules $B/mobile/node_modules
mkdir -p $B/mobile/capture && cp <this-worktree>/mobile/capture/* $B/mobile/capture/
```

The base commit for both variants is `0583aaa0` (`claude/e90-visual-spacing`).

## `.claude/launch.json` entry

Start the server only through the Browser pane's `preview_start` with this config (never from Bash):

```json
{
  "name": "capture-after",
  "runtimeExecutable": "sh",
  "runtimeArgs": ["-c", "cd <variant-tree>/mobile && exec npx vite --config capture/vite.capture.config.ts --host 127.0.0.1 --port 5302 --strictPort"],
  "port": 5302
}
```

This branch's `.claude/launch.json` has `capture-before` (port 5301, base export) and `capture-after` (port 5302, this worktree). Pick a free port for another variant.

## Capture steps

Viewport: `resize_window` width 390, height 844 (Browser pane, DPR 2 → 780×1688 images). Wait about 2 s after each navigation or click before the screenshot.

| # | Screen | URL / action |
|---|---|---|
| 1 | Welcome / sign-in | `http://localhost:<port>/capture/?screen=welcome` |
| 2 | PR list | `http://localhost:<port>/capture/?screen=dashboard` |
| 3 | Opened report | from 2, run JS **open-report** |
| 4 | Settings | reload 2, run JS **open-settings** |
| 5 | Notifications inbox | reload 2, run JS **open-inbox** |
| 6 | Repository switcher sheet | reload 2, run JS **open-repos** |
| 7 | Privacy policy | `http://localhost:<port>/capture/?screen=privacy` |

Run these with `javascript_tool`. They work on the base commit and on this branch, whether Inbox and Settings sit behind the `…` menu or in the top bar:

```js
// open-report: PR #27 has a saved report; on a phone width the tap opens its latest version.
document.querySelector('[aria-label="Select PR #27"]').click();
```
```js
// open-settings
document.querySelector('summary[aria-label="Workspace menu"]')?.click();
setTimeout(() => document.querySelector('[aria-label="Open settings"]').click(), 100);
```
```js
// open-inbox
document.querySelector('summary[aria-label="Workspace menu"]')?.click();
setTimeout(() => document.querySelector('[aria-label="Open Inbox"]').click(), 100);
```
```js
// open-repos
document.querySelector('summary[aria-label^="Repository:"]').click();
```

Then scroll to the top (`window.scrollTo(0,0)`) and take a `computer` screenshot at scale 1. The tool saves a JPEG under the session's `tool-results/` folder (the path is printed after the image). Convert it to the final name:

```bash
sips -s format png <saved.jpg> --out <out-dir>/after-N.png
```

Name files `before-N.png` / `after-N.png` with N from the table. When finished, reset the viewport with `resize_window` preset `desktop` and stop the preview with `preview_stop`.

## Output used for the Claude variant

- Folder: `/Users/jeonggyuju/Project_folder/AgentProof-ui-compare/claude/`. It holds `before-1..7.png` (base `0583aaa0`) and `after-1..7.png` (branch `claude/ui-variant-claude-3789fd`).
- `compare-N.png` sets before and after side by side at half size. It was made with Pillow:

```bash
python3 -c "from PIL import Image
for i in range(1,8):
    a,b=[Image.open(f'{k}-{i}.png').convert('RGB') for k in ('before','after')]
    c=Image.new('RGB',(a.width*2+24,a.height),'white'); c.paste(a,(0,0)); c.paste(b,(a.width+24,0))
    c.resize((c.width//2,c.height//2)).save(f'compare-{i}.png')"
```

- Both variants share the base `0583aaa0`, so the `before-N.png` here also serve as the Neon variant's before shots. Put the Neon after shots in a sibling folder, for example `/Users/jeonggyuju/Project_folder/AgentProof-ui-compare/neon/`.
