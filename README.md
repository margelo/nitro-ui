# Reviewer-authored device check

The parent of this evidence commit is the tested head `968ea098686ebbd172894c35ae826220389bb802` from PR #1479. The comparison used `cb7cabf9516022b77858ebab3241d6eddad698be`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 968ea098686ebbd172894c35ae826220389bb802
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=5c516d96cdaa8ab6dc95c0b26100002e3ab6d24da1de4158f7e43455a048b1ea`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 968ea098686ebbd172894c35ae826220389bb802` with `android` or `ios` and the target device ID. To compare the base, repeat against `cb7cabf9516022b77858ebab3241d6eddad698be`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49722211901).
