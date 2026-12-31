# VAY Surface on Windows x64

Use the native compiler from native/direct/build.ps1. Run TEMP/vay.exe diagnose app.vay, then build app.vay out.exe to an unused path. Use out.exe --data values.txt with trusted UTF-8 key=value lines. Press F5 to reload. Test with --smoke or --snapshot in an empty directory. Snapshots write wide.png and mobile.png. No web, token or bytecode interchange is claimed.

    @A.Cn{}
    Ui{"surface","app","Session","page"}
    Ui{"theme","day","-","paper=#fafafa;ink=#141414;accent=#3558dd"}
    Ui{"theme","night","day","paper=#151820;ink=#ffffff"}
    Ui{"style","page","paper","ink;16;10;16;12"}
    Ui{"style","action","accent","paper;15;10;10;0"}
    Ui{"define","stepper","0","page"}
      Ui{"label","value","{prop}  {state}","page"}
      Ui{"button","plus","Add;inc","action"}
    Ge{}
    Ui{"grid","items","220","page"}
      Ui{"use","first","One","stepper;-"}
      Ui{"use","second","Two","stepper;-"}
    Ge{}
    Ui{"button","theme","Theme;theme","action"}

Each Ui takes four strings. Identifiers use ASCII letters, digits, underscores and hyphens. Keep sibling IDs unique. Omit Ge after surface. Close define, stack, grid, show and overlay with Ge. Define styles before components and components before use. No recursion. Up to 256 source instructions, 1024 expanded nodes, source nesting below 24, expanded depth up to 32.

- theme takes name, earlier parent or -, and semicolon-separated token assignments. The first theme defines up to 32 opaque #RRGGBB names. Include paper, ink and accent. Descendants override existing tokens. Up to 16 palettes.
- style takes name, background token or - for transparent, then foreground;size;radius;padding;gap. Values in pixels. Size 9..72, other dimensions 0..60.
- define takes name, initial integer 0..9999 and root style. use takes ID, property text and definition;variant. A variant is a style replacing the instance root style or - for default. Each instance has an independent bounded integer, including nested instances.
- stack and show take ID, empty text and style. show participates in layout only when local state is nonzero. grid uses a minimum column width of 64..2048 instead of empty text. Rows measure to their tallest visible child.
- label takes ID, text, style. Use {prop}, {state} and {data:key|fallback}. Keep labels short. Text truncates to one line. A meter uses an integer maximum 1..9999 instead of text.
- button takes ID, caption;action and style. Actions are inc, dec, toggle, theme, open:ID and close. Declare overlay at the root with ID, empty text and style. Place a close button inside it. Escape dismisses it. Theme interpolation and click feedback run for 180 ms. Tab and Shift+Tab cycle visible buttons, Enter or Space activates. Page keys and wheel scroll.
- Data is read only from an explicitly supplied file. Use unique keys up to 40 bytes and values up to 512 bytes. Limit 128 entries and 65536 bytes. First equals separates key and value. Malformed reload retains prior state. Session changes do not write back.
