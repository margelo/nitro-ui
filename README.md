# Reviewer-authored device check

The parent of this evidence commit is the tested head `d740c7ba28bfb211e209dc0543c1157df9c2298c` from PR #1640. The comparison used `4db5338685e6ff55a34872efd94e3d11b814833e`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example d740c7ba28bfb211e209dc0543c1157df9c2298c
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=c5fd8c5cf0c2ec4ecefbd717c6541fea948783655b1bac474abf7f9e40955fab`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored d740c7ba28bfb211e209dc0543c1157df9c2298c` with `android` or `ios` and the target device ID. To compare the base, repeat against `4db5338685e6ff55a34872efd94e3d11b814833e`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/53086583046).
