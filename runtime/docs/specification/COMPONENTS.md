# VAY components and reactive state

A .vay entry can instantiate another .vay file with Xi. A component definition is an ordinary VAY interface fragment. It starts with @A. and closes its own groups.

```xny
@A.
Cn{}
Ys{"./panel.vayc"}
Xi{"./card.vay","cpu","{\"title\":\"CPU\",\"value\":\"36%\"}"}
Xi{"./card.vay","gpu","{\"title\":\"GPU\",\"value\":\"18%\"}"}
```

```xny
@A.
Bx{"article","card"}
  El{"h2","#name caption","{{title}}"}
  El{"p","#value value","{{value}}"}
  Li{"Jump to label","#name"}
Ge{}
```

Xi accepts a path relative to the entry directory, a unique instance name, and a JSON object of named string properties. The compiler substitutes strings in text, labels, default input values, captions and the properties passed to nested components. It performs substitution on parsed operands. Tags, instruction names, paths, links and CSS rules are independent of those property values.

Each instance is wrapped in a div with the `xty-instance` name and the instance ID. Its local IDs are prefixed with the instance path. The GPU card's value becomes `gpu--value` and its label link becomes `#gpu--name`. CSS names remain reusable. Scoped queries can use `find("value", instance("gpu"))` in an .vays module.

Component fragments support Bx, Ge, El, Bu, Fd, Ot, Li, Bt, Tx, Pi, Av, Bg, Ic, Ct, Pv, Ib, Ig, Id, Io and Xi. A dialog declared in a fragment is scoped to the instance, along with buttons targeting that dialog. Shared CSS and browser modules are declared by the entry. Asset paths resolve relative to the entry directory. Circular references and symlinks that leave the project fail with a build diagnostic. A graph may contain up to 32 files and four nested component levels, within the language's group-depth and instruction limits. The flattened program, rather than the file references, is stored in the binary and model forms. Companion CSS, scripts and assets are still needed to rebuild it.

## Reactive browser modules

```js
import {ready, find, instance, signal, effect} from "vay:ui";
await ready();

const load = signal(36);
const value = find("value", instance("cpu"));
const stop = effect(() => {
  value.textContent = load.get() + "%";
});
load.set(42);
```

Reading a signal with get inside an effect records a dependency. set queues affected observers once per microtask when the value changes. Changing branches removes stale dependencies on the next run. Calling the returned cleanup function unsubscribes that observer. State is local to the page unless the application explicitly persists it. The helpers use the browser scheduler and are tree-shaken for projects that do not import them.

## Larger programs and compatibility

Version 0.12 raises the program budget to 256 instructions. Binary headers and published opcode IDs stay unchanged. Model vocabulary 12 adds support for wide register references in restricted numeric operands. Programs that fit the 480-entry resource table retain model bundle format 1. When a larger program needs additional strings, format 2 uses an inline UTF-8 escape in resource positions. Decoders for version 0.11 continue to handle earlier bundles within their original limits.

In 0.19, a .vaylib manifest can publish named project-local components and Xi can reference an export using a # suffix. Zr scenes can be authored inside components. [Animation, libraries and Linux](ANIMATION_LIBRARIES_LINUX.md)
