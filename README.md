# Reproduce the review experiment

The reviewer ran the same files and commands against base `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c` and head `22284e1ac41416c3c562a648a911bc6ca395c20a`.
In a disposable checkout with the same toolchain as the [test jobs](https://github.com/margelo/nitro-ui/actions/runs/49360835746), run:

```sh
git worktree add --detach ../test-head 22284e1ac41416c3c562a648a911bc6ca395c20a
python3 experiment.py experiment.json ../test-head 22284e1ac41416c3c562a648a911bc6ca395c20a bd934faf680c720776844f523add441fc137bcd77907f3f440d55617f01d6583 head.json
git worktree add --detach ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c
python3 experiment.py experiment.json ../test-base 935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c bd934faf680c720776844f523add441fc137bcd77907f3f440d55617f01d6583 base.json
```
