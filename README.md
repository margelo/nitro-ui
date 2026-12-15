# Reproduce the review experiment

The reviewer ran the same files and commands against base `c9661121b68b033b4a65d5ef9efbf5402294c228` and head `0ef3b44c32d055156b69236c44635ac0f8e401fb`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49581882367), run:

```sh
git worktree add --detach ../test-head 0ef3b44c32d055156b69236c44635ac0f8e401fb
python3 experiment.py experiment.json ../test-head 0ef3b44c32d055156b69236c44635ac0f8e401fb 5755a74b2f006f6ce0bd8344f4c93a313676890254cd1d49cab532aa7d885518 head.json
git worktree add --detach ../test-base c9661121b68b033b4a65d5ef9efbf5402294c228
python3 experiment.py experiment.json ../test-base c9661121b68b033b4a65d5ef9efbf5402294c228 5755a74b2f006f6ce0bd8344f4c93a313676890254cd1d49cab532aa7d885518 base.json
```
