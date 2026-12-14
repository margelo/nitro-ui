# Reproduce the review experiment

The reviewer ran the same files and commands against base `d75273140dcf8189cecaaad0ca63f2251ca7a979` and head `020e91dc91d1bcd5500b1af05ee9981e69f1beb6`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49334432686), run:

```sh
git worktree add --detach ../test-head 020e91dc91d1bcd5500b1af05ee9981e69f1beb6
python3 experiment.py experiment.json ../test-head 020e91dc91d1bcd5500b1af05ee9981e69f1beb6 81b0a0ee086a80aa5848b83b3dd072abd1bac56688843d394088a261fc07ff80 head.json
git worktree add --detach ../test-base d75273140dcf8189cecaaad0ca63f2251ca7a979
python3 experiment.py experiment.json ../test-base d75273140dcf8189cecaaad0ca63f2251ca7a979 81b0a0ee086a80aa5848b83b3dd072abd1bac56688843d394088a261fc07ff80 base.json
```
