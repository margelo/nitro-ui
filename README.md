# Reproduce the review experiment

The reviewer ran the same files and commands against base `3f774f98f05c05bd449c44d3b918b95b48d26170` and head `cb6b4f4833b0cb9d9e5e914d9445748251047544`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49304363561), run:

```sh
git worktree add --detach ../test-head cb6b4f4833b0cb9d9e5e914d9445748251047544
python3 experiment.py experiment.json ../test-head cb6b4f4833b0cb9d9e5e914d9445748251047544 71a6a77bdf4e9e9a7afbe14ce79fc204072f312c58544742181169a02bc768d6 head.json
git worktree add --detach ../test-base 3f774f98f05c05bd449c44d3b918b95b48d26170
python3 experiment.py experiment.json ../test-base 3f774f98f05c05bd449c44d3b918b95b48d26170 71a6a77bdf4e9e9a7afbe14ce79fc204072f312c58544742181169a02bc768d6 base.json
```
