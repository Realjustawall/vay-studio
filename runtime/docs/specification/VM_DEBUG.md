# VM debugger

`Vm{function,input,"Title"}` renders a debugger for an earlier function and numeric register. Functions are numbered from zero in declaration order. The debugger exposes the current stack, frames, source span when available, and instruction position.

```sh
node cli.mjs debug-vm examples/abnama.vay 0 56
```

With `--script path.json`, the file is a JSON array with up to 128 actions. Supported commands are `inspect`, `into`, `over`, `out`, `continue` and `restart`. A breakpoint action is an object such as `{"breakpoint":4,"enabled":true}`, where the index identifies an executable opcode in the overall instruction list. Results include an initial snapshot and one snapshot per action.

See [vm-debug.mjs](../../src/vm-debug.mjs), [vm.mjs](../../src/vm.mjs) and [vm-workbench.vay](../../examples/vm-workbench.vay).
