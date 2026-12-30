# VAY text and binary grammar

```ebnf
program     = "@A." instruction { instruction } EOF ;
instruction = mnemonic "{" [ operand { "," operand } ] "}" ;
mnemonic    = UPPER [ LOWER ] ;
operand     = integer | json_string ;
integer     = [ "-" ] ( "0" | NONZERO { DIGIT } ) ;
```

The registry fixes arity and types. The parser accepts whitespace between tokens and the formatter removes it. Strings use JSON escapes and well-formed Unicode. Text offsets count UTF-16 code units. The program limit is 256 instructions and each text operand is limited to 512 UTF-8 bytes. Numeric literals are signed 16-bit integers. References are zero-based ordinals of preceding instructions that allocate a register, with exact type matching. Errors have an XNY-E code and a zero-based offset when available.

| ID | Text | Operand order and behavior |
|---|---|---|
| 2 | Nm | Initial number, positive up step, positive down step, reset value. Renders a standalone number control. |
| 3 | T | Heading text. |
| 4 | N | Initial number. Allocates a numeric register. |
| 5 | I | Initial number. Allocates a numeric register and renders an input. |
| 6 | V | Numeric register to display. |
| 7 | C | Left register, right register, output register, operation 0–3 for addition, subtraction, multiplication, division. Renders an action button. |
| 8 | P | Allocates a persisted task-list register. Requires local-storage. |
| 9 | S | Allocates an empty string register. |
| 10 | L | List register, string input register. Renders add, toggle and delete controls. Requires local-storage. |
| 11 | B | Numeric register, integer, operation 0 for add or 1 for set. Renders an action button. |
| 14 | A | Stable application identity. If present, this instruction appears first. |
| 15 | G | Page label. Starts a page extending to the next G or the end of the app. |
| 16 | Q | Explicit storage slot 0–31. Allocates a task-list register and requires A. |
| 17 | K | Explicit slot and initial integer 0–32767. Allocates a stock register and requires A. |
| 18 | W | Stock register and accessible output label. |
| 19 | M | Stock register, positive amount, mode 0 for receive or 1 for ship, and button label. |

The A operand is a JSON string containing 1–48 lowercase ASCII letters, digits or hyphens. Storage slots cannot be reused in an app. Page boundaries leave registers global and declaration order unchanged. Q, K and M require local-storage.

## Typed records

`Db{slot,"name:type,..."}` declares a table. `Ed{table,"title","description"}` renders its editor, and `Al{table,column,limit,"label"}` counts records at or below a numeric threshold. The schema operand uses a dedicated mask for valid field names, types and optional or unique markers. [Records instruction specification](../docs/specification/RECORDS.md)

## Interactive debugging

`Vm{function,input,"title"}` renders a debugger for a declared integer VM function and earlier numeric register. [Debugger contract](../docs/specification/VM_DEBUG.md)

## Design components

`Ic{icon,"Accessible label"}` renders a bundled icon. `Hi{icon,"Title","Description"}` adds a heading and document title. `Sb{tone,"Title","Message"}` presents a semantic notice. `Dc{icon,"Summary"}…Ge{}` groups nested instructions in a disclosure. Icon IDs are validated against the pinned local catalog. [Design Library instructions](../docs/specification/DESIGN_LIBRARY.md)

## Binary

XNY-B starts with bytes 58 4E 59 01 in hexadecimal. Each instruction stores its one-byte opcode followed by typed operands in registry order. Integers and references use ZigZag and canonical unsigned LEB128. Text uses a canonical unsigned LEB128 byte length followed by UTF-8. One zero byte terminates the program. No trailing bytes are permitted. Binary offsets count bytes.

## Model vocabulary

| IDs | Meaning |
|---|---|
| 0, 1 | Root and EOS |
| IDs listed in the vocabulary | Stable single-token opcodes in opcode positions |
| 12 | Wide integer followed by two byte IDs, storing value + 32768 big-endian |
| 13 | End of text operand |
| 32–159 | Values −32 through 95 |
| 256–511 | Byte values 0 through 255 |
| 21 | Padding for external batches. Excluded from canonical program streams and decoder masks. |
| Other | Reserved |

Numeric and text operand types come from the preceding opcode and operand slot. Structural braces and commas consume zero native tokens. Inference calls createDecoder(grants), then next() before each emitted ID and push(id) after selection. The mask tracks register types, capabilities, operand ranges, Unicode continuation bytes, and EOS eligibility. A complete output includes EOS and passes through the shared IR validator. Model token offsets count IDs. Tokens are vocabulary IDs, so their count is independent of UTF-8 source length and of general LLM tokenizers.

The machine-readable [vocabulary](vocabulary.json) is emitted by node cli.mjs vocabulary. The current vocabulary preserves published opcode IDs and padding. Binary container version 1 is unchanged because layout and operand encoding remain compatible. Older tools reject newly introduced opcodes. See [execution semantics](../docs/specification/SEMANTICS.md).

### Resource-conditioned tokens

The optional version 1 model bundle contains version, resources and ids. The resource table is established before decoding. Vocabulary 10 holds up to 480 distinct strings, each a well-formed Unicode value of at most 512 UTF-8 bytes. The encoder interns strings by first occurrence. In a text, identity or schema operand slot, indices 0 through 447 use token 64 + index and indices 448 through 479 use token 32 + index − 448. Token values in a resource slot are decoded independently of numeric and opcode slots. The normal UTF-8 byte stream and end-of-text marker remain available in inline mode. A resource-conditioned decoder filters references by the expected operand type. Its masks also exclude instructions whose text operands cannot be supplied by the table. The table is counted separately when measuring model IDs.

## Designs, typography and adaptive layout

| ID | Text | Operand order and behavior |
| --- | --- | --- |
| 69 | `Ty` | Font profile. 0 automatic, 1 Vazirmatn, 2 Noto Sans Arabic, 3 Noto Naskh Arabic, 4 Noto Kufi Arabic, 5 Readex Pro. Declare it once outside groups. |
| 70 | `Ag` | Minimum card width in rem (8–32), maximum columns (1–6). Put content between `Ag` and `Ge`. It reflows as the container narrows. |
| 71 | `Mx` | Sample matrix dimension (1–1024), compute engine (0 Auto, 1 CPU, 2 WebGPU), heading. Optional square numeric CSV inputs replace the sample matrices. |
| 72 | `Li` | Label and destination. Accepts paths beginning with `./` or `/`, fragment links, and HTTPS URLs without credentials. |

`Ln{"fa-ir",1}` sets RTL and selects Vazirmatn with automatic typography. Without a locale, Arabic-script text activates Vazirmatn automatically. The compiler embeds the selected font’s Arabic and Latin subsets and license in the generated standalone application. Older programs keep their instruction IDs and operands. New opcodes require vocabulary 5. The binary container and model-resource format versions are unchanged.

`Th` chooses a palette, page layout, density and appearance. `Ty` independently chooses typography. `xny themes` lists the 5,400 concrete combinations of 24 palettes, five layouts, three densities, three appearance modes and five font profiles. Every key supplies the exact operands for `Th` and `Ty`.

`Mx` declares local compute. The CPU path runs outside the UI thread in a browser Worker. The GPU path uses a tiled WebGPU shader. Automatic mode tries WebGPU from dimension 128 when present and falls back to CPU if unavailable. Explicit GPU mode reports unavailability instead of switching engines. Input and output use IEEE float32 storage. CPU intermediates use JavaScript number precision and GPU intermediates use float32, so arbitrary decimal inputs can yield different rounding. The panel reports elapsed time including input preparation, setup and readback. A software GPU adapter is identified when the browser supplies that information.

A numeric CSV has no headers. Its row and column counts must match, both files must have the same dimension, file size is limited to 16 MiB per file, and every cell is finite with magnitude at most 1,000,000. A completed matrix can be downloaded as CSV.

## Kanban boards

Opcode 73, `Kb{slot,title,columnJson,cardJson}`, creates a locally persisted board. Declare an application identity with `A` before using it. The storage slot is unique across the program.

- `columnJson` is a JSON array of two to six unique nonempty column labels, in display order. Moving a card into the final column counts it toward completion.
- `cardJson` is a JSON array of starter cards, each written as `[columnIndex,title,priority,note?]`. Column indices start at zero. Priority 0 is normal, 1 is high, and 2 is urgent. The existing 512-byte limit applies to each text operand. The editable board supports up to 200 cards.
- The board supports mouse and touch dragging, cross-column auto-scroll, card reordering, and keyboard moves using Alt plus an arrow key while the grip is focused. With reduced motion enabled, movement animations are suppressed.
- The browser stores edits per origin, application identity, and slot. The original seed is used only when there is no saved board. The web target and the React host renderer support this instruction with a writable storage adapter.

The model vocabulary version is 6. The new ID does not change older opcode or token meanings.

## Design components and tabs in 0.7

| ID | Text | Operand order and behavior |
| --- | --- | --- |
| 74 | `Pn` | Icon, tone (0 neutral, 1 information, 2 warning, 3 success), heading, description. Opens a named panel. Close with `Ge`. |
| 75 | `Bg` | Tone and label. Renders a status badge. |
| 76 | `Bt` | Icon, variant (0 primary, 1 quiet, 2 outlined), label, destination. Destination rules match `Li`. |
| 77 | `Ts` | Accessible tab group label and the label of its first tab. Starts the first panel. |
| 78 | `Ta` | Label of the next tab. Valid directly inside `Ts`. Close nested groups before starting another tab. A `Ts` group requires at least one `Ta` before `Ge`. |

The model vocabulary version is 7. Earlier IDs and serialization versions are preserved. Palette indices now run from 0 to 39. Font profiles 6–11 are Estedad, Alexandria, Cairo, Markazi Text, Lalezar, and IBM Plex Sans Arabic. The icon operands accept the expanded [catalog](../docs/specification/DESIGN_LIBRARY.md).

## Navigation and addressed assets in 0.8

| ID | Text | Operand order |
| --- | --- | --- |
| 79 | `Nv` | Physical edge, initial mode, brand title |
| 80 | `Nl` | Local logo path, alternative text |
| 81 | `Tf` | Font address, minimum weight, maximum weight |
| 82 | `Pi` | Image address, alternative text, caption |
| 83 | `Av` | Audio or video address, title, optional poster address as an empty string or image address |
| 84 | `Ni` | Bundled navigation icon ID, accessible label |

The model vocabulary version is 8. Prior opcode IDs and the binary format remain valid. Direct resources use the `program-assets` capability. See [navigation, assets and playback](../docs/specification/NAVIGATION_ASSETS.md) for mode values, allowed formats, path resolution and platform support.

## Interface authoring in 0.9

| ID | Text | Operand order |
| --- | --- | --- |
| 85 | `Mu` | Library brand, featured release, description, optional local hero art |
| 86 | `Tr` | Local audio, track title, artist, genre, optional local cover art |
| 87 | `Ux` | Spacing in pixels, radius in pixels, optional local texture, opacity percentage |
| 88 | `Px` | Audio-library region, position |
| 89 | `Pc` | Comma-separated order of the playback controls |

Vocabulary 9 preserves previous IDs. The binary container version is unchanged. See [interface authoring and audio libraries](../docs/specification/UI_AUTHORING.md).

## Embedded CSS and composition in 0.10

| ID | Text | Operand order |
| --- | --- | --- |
| 90 | `Cn` | None. Start with a blank layout. |
| 91 | `Bx` | Semantic group tag, reusable names with optional anchor. Close with `Ge`. |
| 92 | `El` | Semantic text tag, reusable names with optional anchor, text. |
| 93 | `Cs` | Scoped target, condition, embedded CSS declarations. |
| 94 | `Kf` | Animation name, percent, keyframe declarations. |

Model vocabulary 10 retains existing opcode IDs and the binary format. See [embedded CSS and composition](../docs/specification/EMBEDDED_CSS.md).

## Web companions in 0.11

| ID | Text | Operand order |
| --- | --- | --- |
| 95 | Ys | Relative .vayc stylesheet path |
| 96 | Yj | Relative .vays module path |
| 97 | Yo | Resource kind and exact HTTPS origin |
| 98 | Bu | Names and label for a native button |
| 99 | Fd | Input type, names, accessible label and initial value |
| 100 | Ot | Names and accessible label for a dynamic region |

Model vocabulary 11 preserves earlier IDs. [VAY web projects](../docs/specification/VAY_PROJECT.md)

## Components and model compatibility in 0.12

Xi is lowered while loading a .vay entry. Expanded programs use the existing IR and binary opcodes. Model vocabulary 12 accepts wide typed references and includes a mixed resource-bundle format. See [VAY components and reactive state](../docs/specification/COMPONENTS.md).

## Analysis in 0.14

Opcode 101 is An{title,sample}. The optional sample is a local table asset. The web workspace uses the shared table and analysis libraries. The host runner reads !flow jobs separately from the interactive IR. [Data and host workflows](../docs/specification/DATAFLOW.md)

## Canvas visuals in 0.15

- `Ct{title,path,x,series,mode}` draws a chart from a local table. Separate up to six Y-series names with vertical bars. Supported modes are line, scatter and bar.
- `Pv{title,paths}` opens an embedded and local-file viewer. Separate up to eight bundled asset paths with vertical bars. An empty operand opens an empty viewer.
- Vocabulary 15 adds IDs 102 and 103. Earlier opcode and token IDs and the binary format are preserved.

## Declarative UI interaction in 0.16

- Iu declares a bounded named state with an initial value and memory, local or url storage.
- Ib writes a declared value and Ig opens a conditional group that closes with Ge.
- Id opens a dialog group that closes with Ge. Io opens a named dialog at runtime.
- Vocabulary 16 adds opcode IDs 104 through 108 without changing the binary format or earlier IDs.

## Audio deck in 0.17

- Ad declares a local audio asset and its title, artist, genre and optional artwork for the composable deck.
- Opcode 109 and vocabulary 17 retain earlier IDs and the binary format.

## Icon components and standalone deck in 0.18

- Ix renders a named icon with an optional accessible label.
- Bi renders a labeled icon button with icon-only, labeled or responsive presentation.
- Ak mounts the trusted Ad audio deck. Android requires Ak to build the deck with local styles and rejects authored scripts and network grants.
- Vocabulary 18 adds opcodes 110 to 112. Earlier opcode and token IDs and the binary format are preserved.

## Animation and scene instructions in 0.19

- Ya declares a local .vaya file and compiles typed motion into CSS.
- Zr renders an interactive cube, diamond or torus with a color and label.
- Xi accepts a local .vaylib manifest with a named export after #. Yj accepts browser .vayjslib entry modules.
- Vocabulary 19 adds opcode IDs 113 and 114 while preserving the previous opcode identities and binary format.

## UI source expansion

Ui takes four JSON strings for the component type, unique name, label and value. The compiler expands it to existing instructions before binary encoding. See [Canvas](../docs/CANVAS.md) and [the component index](../docs/REFERENCE.md#canvas-components).
