# Reproduce the review experiment

The reviewer ran the same files and commands against base `6618e138336b05031e3805dc40ba9c6d6840415a` and head `c03a80beed3afd597a94ddc0957decb99b6be212`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50099045727), run:

```sh
git worktree add --detach ../test-head c03a80beed3afd597a94ddc0957decb99b6be212
python3 experiment.py experiment.json ../test-head c03a80beed3afd597a94ddc0957decb99b6be212 3c150e74c0894eb4a19a2057b16eb22a14dbf7d3a2ca0000cec63ff79fb0f7d7 head.json
git worktree add --detach ../test-base 6618e138336b05031e3805dc40ba9c6d6840415a
python3 experiment.py experiment.json ../test-base 6618e138336b05031e3805dc40ba9c6d6840415a 3c150e74c0894eb4a19a2057b16eb22a14dbf7d3a2ca0000cec63ff79fb0f7d7 base.json
```
