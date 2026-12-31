# Surface 2.0 experimental bindings

Choose a component boundary for each independently mutable value. Identify fields and events before choosing styles. Compose the smallest useful tree with label, row, grid, stack, when and each. Put field, input and event declarations directly on the surface or directly inside define. Use a unique name in each scope. Names may contain dotted segments representing flattened paths. No object replacement, general functions, recursion or async handlers are available.

Every Ui uses four strings. Preserve @A.Cn{} and the base Surface rules in surface.md. Tokens are opaque #RRGGBB. Never embed code as a property. Run the native compiler diagnose command and then build to a fresh path. Use --snapshot in a clean folder. The reference below is the exact independently compiled lab input. It uses only public primitives.

- field and input take a name, type and default literal. int accepts -99999 to 99999, bool accepts true or false, text accepts up to 255 UTF-8 bytes and int[] accepts up to 64 comma-separated integers. Empty list uses an empty string. Inputs are immutable. In use, append semicolon-separated name=value overrides after the component and variant. Each instance owns a separate set of cells.
- Insert {@path} in a label or button. Lists also expose {@path:count} and {@path:sum}. Use each with a list path and style to draw ordered integer rows. Use when with a bool path and style, then its children and Ge. External labels still use {data:key|fallback} with --data and F5. External data cannot dispatch events.
- event takes name, action sequence and -. Use emit:name on a button. Separate commands by |. add, set and push take verb:path:value. Prefix a value with @ to read a compatible field in this instance. flip, pop and reverse take verb:path. Commands run left to right. Integer addition saturates. Pop on empty and push on full are no-ops. No quoting for delimiters inside commands. Limit 16 operations per event, 4096 expanded operations and 1024 expanded cells.
- row takes positive integer weights separated by commas, then a style. Close with Ge. One weight per direct child, at most 16 children, weights 1..100. If estimated child widths exceed their shares the row becomes a stack. Estimates use character counts, not shaped font measurement.
- The style payload accepts foreground;size;radius;padding;gap or extends it with ;gradientEnd;outline;width;fillAlpha;durationMs. Use - for absent gradient and outline. Width 0..12, fill alpha 0..255, duration 0..3000. Duration applies to the activating button's feedback and theme transition. It is not a per-property animation timeline.

## Verified composition

    @A.Cn{}
    Ui{"surface","root","Binding test","base"}
    Ui{"theme","paper","-","paper=#f6f5f2;ink=#202837;accent=#5145b0;edge=#a29edf;shade=#23204b"}
    Ui{"theme","night","paper","paper=#10121c;ink=#f6f5f2"}
    Ui{"style","base","paper","ink;16;0;16;12"}
    Ui{"style","tile","-","ink;20;14;18;10;-;edge;2;255;250"}
    Ui{"style","hot","accent","paper;16;12;10;6;shade;edge;2;240;350"}
    Ui{"define","unit","0","tile"}
    Ui{"input","step","int","2"}
    Ui{"input","title","text","Default"}
    Ui{"field","line.values","int[]","8,13"}
    Ui{"field","line.active","bool","false"}
    Ui{"field","line.delta","int","0"}
    Ui{"field","line.status","text","Before"}
    Ui{"event","advance","add:line.delta:@step|push:line.values:@line.delta|reverse:line.values|flip:line.active|set:line.status:After","-"}
    Ui{"event","trim","pop:line.values","-"}
    Ui{"label","title","{@title}   /   {@line.status}","tile"}
    Ui{"label","summary","{@line.values:count} items   /   sum {@line.values:sum}","tile"}
    Ui{"each","values","line.values","tile"}
    Ui{"when","details","line.active","base"}
    Ui{"label","delta","Delta {@line.delta}","base"}
    Ge{}
    Ui{"row","bar","2,1","base"}
    Ui{"button","act","Advance;emit:advance","hot"}
    Ui{"button","trim","Trim;emit:trim","hot"}
    Ge{}
    Ge{}
    Ui{"row","columns","3,2","base"}
    Ui{"use","left","","unit;-;step=5;title=First"}
    Ui{"use","right","","unit;-;step=7;title=Second"}
    Ge{}
    Ui{"label","external","{data:check|Unbound}","base"}
    Ui{"button","change","Theme;theme","hot"}
