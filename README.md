# Reproduce the review experiment

The reviewer ran the same files and commands against base `0ab16ab8bc019baaa8d76b4dc5ce545967ac3ede` and head `8693af19f6f04fd61a069de2059b2b73260d6bd9`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/50026509098), run:

```sh
git worktree add --detach ../test-head 8693af19f6f04fd61a069de2059b2b73260d6bd9
python3 experiment.py experiment.json ../test-head 8693af19f6f04fd61a069de2059b2b73260d6bd9 e239db77e3bbc14a3e5fe448bc939af4a86db092600da9db190f6ffae8dd29c3 head.json
git worktree add --detach ../test-base 0ab16ab8bc019baaa8d76b4dc5ce545967ac3ede
python3 experiment.py experiment.json ../test-base 0ab16ab8bc019baaa8d76b4dc5ce545967ac3ede e239db77e3bbc14a3e5fe448bc939af4a86db092600da9db190f6ffae8dd29c3 base.json
```
