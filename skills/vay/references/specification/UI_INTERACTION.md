# Declarative UI interactions

VAY 0.16 adds five web instructions that work inside the blank canvas and can be combined with charts, file previews and the other standard widgets.

```xny
@A.Cn{}
Iu{"view","grid","url"}
Ib{"tab","Grid","view","grid"}Ib{"tab","List","view","list"}
Ig{"section","panel","view","grid"}El{"h2","","Grid view"}Ge{}
Ig{"section","panel","view","list"}Io{"outline","Read notes","notes"}Ge{}
Id{"drawer","notes","Notes","right"}El{"p","","This panel belongs to the layout."}Ge{}
```

| Instruction | Operands |
| --- | --- |
| Iu | State name, initial value, storage |
| Ib | Authored element names, button label, state name, assigned value |
| Ig | Semantic box tag, authored element names, state name, required value. Ends with Ge |
| Id | Authored style names, unique dialog name, heading, placement. Ends with Ge |
| Io | Authored element names, button label, dialog name |

State names and values start with a lowercase ASCII letter and use up to 32 lowercase letters, digits and hyphens. The initial value and values assigned by Ib form the allowed set. Invalid URL or saved values fall back to the initial value. Up to 16 states and 16 dialogs can appear in a program.

Storage values are memory, local and url. Memory resets when the page loads. Local uses the browser's storage under the application namespace and updates other tabs. URL uses the `xny-` query parameter for a declared state, preserves unrelated parameters, and supports browser Back and Forward. Changing a value back to its initial setting removes its parameter. If the browser denies a storage operation the interface still updates in the session.

Dialog placements are left, right, bottom and center. Panels use the browser's modal dialog, with Escape, a close button and backdrop dismissal. Focus returns to the opener when it remains visible. Only one authored modal opens at a time. Opening motion respects reduced-motion preferences. In reusable components, local dialogs and the buttons opening them are scoped per instance. State names are shared across the application so controls in different fragments can coordinate.

## Styling

```text
!vay
$cards | cols:3/1rem
?layout=list $cards | gr:minmax(0,1fr)
?theme=dark | --xny-paper:#1d2523; --xny-ink:#f2f0e9
```

A selector beginning with `?name=value` matches the canvas with that state. It can target a descendant named with the existing `$name` shorthand. Authors can add their own layout, colors, media conditions and responsive styles.

These operators use capability `ui-interaction`. IDs 104 through 108 and vocabulary 16 retain all prior opcode IDs and the binary format. A canvas composed entirely of lightweight elements, interaction operators and direct images uses the lightweight browser runtime. When the program uses a widget that needs the full browser renderer, the same interaction controller runs after rendering. The new operators target web.
