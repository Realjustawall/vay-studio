# VAY Canvas

Open VAY-Canvas.html locally in a browser. Choose **New canvas** for a blank design. Add components, select a layer to edit its content, reorder layers and adjust spacing, radius and colors. Check the narrow preview before downloading the .vay source.

## Working from scratch

```vay
@A.
Cn{}
Ui{"metric","sales","Orders","712"}
Ui{"progress","goal","Monthly goal","68"}
Cs{"@","display:grid;gap:16px;padding:24px"}
Cs{"sales","border-radius:24px"}
```

Ui takes a component type, unique instance name, label and value as strings. Use a lowercase letter followed by up to 20 lowercase letters, digits or hyphens for the name. Progress accepts 0 through 100. The compiler expands these declarations into VAY instructions. Target the instance name with Cs for individual styling or ui-box for shared styling.

## Starting points

- Compose with 28 components and 3,600 color combinations (360 hues, five saturation levels and two brightness modes).
- Choose from 2,400 generated arrangements combining 12 briefs, 20 component groups and 10 layout settings.
- Browse 100 application templates with 40 palettes each. These give 4,000 variations.

Editing Source switches to manual mode. Use Undo to return to the previous visual state. Download before switching designs. The preview runs self-contained web UI in a sandbox. External project assets and operating system integrations need a separate project build.

## CLI

Run from the VAY directory with project dependencies installed. Choose unused filenames for generated files.

```sh
node cli.mjs ui list
node cli.mjs ui blank empty.vay
node cli.mjs ui compose board.vay 1210 hero metric progress switch counter
node cli.mjs ui layout launch.vay launch-overview-split
node cli.mjs ui template app.vay asset-register 12
node cli.mjs ui gallery canvas.html
node cli.mjs build board.vay --target web
node --test tests/ui-catalog.test.mjs
```

Compose uses color indices 0 through 3599. Template palette indices run from 0 through 39.
