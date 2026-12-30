# Embedded CSS and composition in VAY

VAY 0.10 can build a screen from semantic elements and built-in components. An application can keep structure, visual rules and application logic in the same `.vay` file. Local fonts and images still use VAY's asset pipeline.

```xny
@A.
Ln{"en-us",0}
Th{27,1,1,2}
Cn{}
Cs{"@","","--x-panel:#242139;padding:24px"}
Cs{"cards","","display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px"}
Cs{"cards","<=620","grid-template-columns:1fr"}
Cs{"card","","padding:20px;border-radius:12px;background:var(--x-panel)"}
Cs{"card/link","hover","color:var(--xny-accent)"}
Bx{"section","cards"}
  Bx{"article","#recording card"}
    El{"h1","title","Recording"}
    Li{"Read notes","#notes"}
  Ge{}
  El{"p","#notes card","Notes from the field."}
Ge{}
```

## Structure and targets

- `Cn{}` opts into a blank canvas. Place it after the optional app, font, locale and theme declarations, and before the interface. Use existing VAY components inside the same composition.
- `Bx{tag,names}` opens a semantic group and `Ge{}` closes it. Available tags are div, section, article, header, footer, aside, nav, figure, ul, ol and li.
- `El{tag,names,text}` adds heading or text content. The text is escaped by the renderer. Tags include h1 through h6, p, span, strong, em, small, code and figcaption.
- The names string can hold up to eight reusable names. An optional leading `#anchor` is unique within the default document. The `Li` instruction can link to that anchor.
- `Cs{target,condition,declarations}` emits scoped rules. Target `@` styles the app root. A name such as `card` styles all matching elements. `cards>card` targets a direct child and comma-separated targets share declarations. A suffix such as `/button`, `/link`, `/heading`, `/image`, `/player`, `/stage`, `/video`, `/audio`, `/input`, `/slider` or `/select` styles the corresponding part inside a named container.
- Use ordinary CSS declarations inside the string. The engine includes grid areas, Flexbox, spacing, positions, units, gradients, type, color, borders, shadows, transforms and transitions. Use reusable variables named `--x-name` and theme tokens `--xny-accent`, `--xny-paper`, `--xny-ink` and `--xny-muted`. Set the input image with `asset("assets/texture.webp")`, with quotes escaped inside the VAY string. The compiler embeds it in the document.
- The CSS parser accepts a constrained set of targets, properties and functions. Browser-specific syntax, arbitrary CSS selectors, raw URLs, imports and arbitrary HTML are outside the format. The compiler checks known property grammars and reports the source line, column and invalid property. The browser resolves variables, CSS math and cascade. Rules are applied in source order subject to selector specificity.

## Conditions and motion

Use an empty condition for a general rule, `<=720` and `>=900` for viewport widths in pixels, and `hover`, `focus-visible`, `disabled` and related names for element states. Combine conditions with `&`, as in `<=720&hover`. `dark` and `light` match system color preference. `motion` and `reduce` match the user's motion setting. `hoverable` and `touch` match the primary pointer.

For a component-width breakpoint, set `container-type:inline-size;container-name:panel` on an ancestor and use `panel<=480` on a descendant rule.

```xny
Kf{"x-arrive",0,"opacity:0;transform:translateY(12px)"}
Kf{"x-arrive",100,"opacity:1;transform:translateY(0px)"}
Cs{"intro","motion","animation:x-arrive 420ms ease-out both"}
```

`Kf{name,percent,declarations}` declares a keyframe between 0 and 100. Names begin with `x-`. Use the `motion` condition when enabling nonessential animation.

## Integration

Existing projects can use `Cs` without `Cn`. An audio library has style names for `workspace`, `library`, `header`, `feature`, `tracklist`, `now-playing`, `player`, `controls` and `search`. In a standard UI, use named `Bx` groups to style existing components. The standalone compiler uses the same CSS pipeline for output rendered by the native shells, although the 0.10 release was exercised only in Chromium on Linux. Authored CSS and image references carry the `program-assets` capability.
