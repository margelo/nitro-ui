# Reproduce the review experiment

The reviewer ran the same files and commands against base `85ccd4d095f5de6849224f34379ebee91fa5bd6a` and head `6cd53784284eb1b2a3b5aea1d97096db5466066d`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/51036088468), run:

```sh
git worktree add --detach ../test-head 6cd53784284eb1b2a3b5aea1d97096db5466066d
python3 experiment.py experiment.json ../test-head 6cd53784284eb1b2a3b5aea1d97096db5466066d 8ea14d4c9ece290a06f9e23a681ed949ace231af030a3e989a176a1ce28f0210 head.json
git worktree add --detach ../test-base 85ccd4d095f5de6849224f34379ebee91fa5bd6a
python3 experiment.py experiment.json ../test-base 85ccd4d095f5de6849224f34379ebee91fa5bd6a 8ea14d4c9ece290a06f9e23a681ed949ace231af030a3e989a176a1ce28f0210 base.json
```
