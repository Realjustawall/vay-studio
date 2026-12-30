# Interactive layouts and VM debugging

Build the examples with Node 24 after running `npm ci` in the VAY directory.

```sh
node cli.mjs build examples/solstice.vay --target web
node cli.mjs build examples/vm-workbench.vay --target web
```

Open the resulting HTML files in a browser. Solstice uses VAY instructions, scoped styling and native checkbox controls. No companion JavaScript file is required.

## Layout rules

Use two arguments for an unconditional rule. Add a condition between the target and declarations for an interactive rule.

```text
@A.
Cn{}
El{"h1","title","Evening"}
Fd{"checkbox","night","Moonlight","false"}
Cs{"title","color:#792053"}
Cs{"title","when=night:checked","color:#6951dc"}
Cs{"title/after","when=night:checked","display:inline-block;width:12px;height:12px;background:currentColor;border-radius:50%"}
```

- A `/before` or `/after` target creates a decorative layer with empty content. Put meaningful text in a real element. Keep layers and regular elements in separate rules.
- `when=name:state` activates a rule based on a named element in the styled root. States include checked, hover, pressed, expanded and focus-visible. The browser must support the CSS :has selector.
- Use first, last, odd, even or item=3 for sibling positions. Combine terms with &. A rule accepts up to four terms.
- Use portrait, landscape, fine, contrast, motion and reduce to adapt layout and animations. Provide keyboard focus and reduced-motion styles.
- The web renderer supports these rules. Direct Win32, GTK and Android widget builds cover the smaller instruction subset documented in NATIVE-BUILDS.md.

## Arithmetic

`Op{"multiply"}` and `Op{"*"}` both produce `Op{2}`. C and H accept add, subtract, multiply and divide or their symbols. Op also supports remainder, less, equal, greater, min and max. Numeric codes remain the serialized representation.

## Debugging

In VM Workbench, tick a breakpoint and choose the stack top, function argument, call depth or hit count. Step back replays the original inputs to the preceding instruction. Drag Replay to revisit earlier steps. Restart refreshes input values and keeps breakpoints.

For the command line, save the following as actions.json. The example runs function 1 with argument 4, pauses before instruction 9, then steps into the call and rewinds.

```json
[
  {"breakpoint":9,"enabled":true,"when":{"field":"argument","op":"eq","value":4}},
  "continue", "into", "back", {"seek":0}, "restart"
]
```

```sh
node cli.mjs debug-vm examples/vm-workbench.vay 1 4 --script actions.json
```

Fields are top, argument, depth and hit. Comparisons are eq, ne, lt, le, gt and ge. Counts start at one. Replay ignores breakpoints until the requested step or the end of execution. This debugger operates on VAY VM functions.
