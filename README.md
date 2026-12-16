# Reproduce the review experiment

The reviewer ran the same files and commands against base `da1a895188e0110f54c3dd950fd57e74f027318a` and head `be717c15a1fbb18acc84e942d0cdcde277a0c105`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49838249496), run:

```sh
git worktree add --detach ../test-head be717c15a1fbb18acc84e942d0cdcde277a0c105
python3 experiment.py experiment.json ../test-head be717c15a1fbb18acc84e942d0cdcde277a0c105 2961cb5147d345450407cc6d6043b165eb23fe8107758933756697d7d1fd5057 head.json
git worktree add --detach ../test-base da1a895188e0110f54c3dd950fd57e74f027318a
python3 experiment.py experiment.json ../test-base da1a895188e0110f54c3dd950fd57e74f027318a 2961cb5147d345450407cc6d6043b165eb23fe8107758933756697d7d1fd5057 base.json
```
