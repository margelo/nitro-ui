# Reviewer-authored device check

The parent of this evidence commit is the tested head `592a6042aaf75738b87add2317d4b4d396f0808f` from PR #1376. The comparison used `f335f7bf6fee2312ad7b88f9ace3e98498baca48`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 592a6042aaf75738b87add2317d4b4d396f0808f
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=027f294e8254c25f09f417e09bcb2b1790245c9363f294e6cae0a0497fb028ee`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 592a6042aaf75738b87add2317d4b4d396f0808f` with `android` or `ios` and the target device ID. To compare the base, repeat against `f335f7bf6fee2312ad7b88f9ace3e98498baca48`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49918645957).
