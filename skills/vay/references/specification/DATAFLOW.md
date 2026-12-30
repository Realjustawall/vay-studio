# Data, numerical libraries and host workflows

VAY 0.14 adds a built-in analytics workspace, four browser libraries and a host dataflow runner. All use the same table and statistics functions.

## Built-in analytics panel

```xny
@A.
Ln{"en-us",0}
Th{27,1,1,2}
An{"SPECTRA","assets/tunnel-run.csv"}
```

An is opcode 101. Its operands are a screen title and an optional local sample file. Use an empty second operand to open an empty workspace. The compiler checks a referenced CSV, TSV or JSON table and embeds it. A browser file picker can open another table and select two numeric columns for the regression chart. The table supports paging, cell edits, undo, CSV export and JSON reporting. Edits are held in memory until exported.

The standard visual layout works without .vayc or .vays in the application. Standalone An uses the wide analysis layout and collapses its panels on narrow screens. An currently requires the web target. Existing Windows and Android native capabilities retain their earlier contracts.

## Standard browser libraries

```text
!vay
use readTable numberColumn from table
use describe regression movingMean from stats
use solveLinear leastSquares from linear
use readFileTable downloadTable from files
```

| Import | Capabilities |
| --- | --- |
| vay:table | CSV and TSV with quoting, rectangular JSON records or rows, columns, numeric columns, cell edits, column selection, rename, derived columns and CSV, TSV or JSON output |
| vay:stats | Count and missing values, mean, median, sample standard deviation, P95, quantiles, rolling mean and paired linear regression |
| vay:linear | Square systems and overdetermined least squares using normalized columns and QR Householder reflections |
| vay:files | User-selected UTF-8 files, table imports and browser download helpers |

Table import accepts UTF-8 files up to 16 MiB and tables of up to 100,000 rows and 64 columns. Embedded samples are limited to 4 MiB. JSON output uses labels and rows so an empty result keeps its schema and numeric values can retain their type. Spreadsheet exports prefix potentially active text cells with an apostrophe. Numerical summaries omit missing, nonnumeric or out-of-range observations. Regression uses paired samples. Rolling windows return null until the window is full and ignore missing samples inside the window. Linear systems have at most 4,096 rows and 256 columns. Singular or numerically rank-deficient systems are reported as errors. These are floating-point operations.

## Host commands

A .vay file with a !flow header defines a bounded, typed dataflow.

```text
!flow
read "assets/tunnel-run.csv"
keep "Pressure_kPa" >= 31
derive "calibrated" "Pressure_kPa" * 1.025
moving "mean_8" "calibrated" 8
fit "Elapsed_s" "calibrated"
summary "calibrated"
select "Elapsed_s" "calibrated" "mean_8"
write "normalized.csv"
report "report.json"
```

```sh
node cli.mjs dataflow path/to/job.vay --workspace path/to/data
```

The workspace defaults to the job directory. Read starts the flow. Keep filters a numeric column, or compares a string with = or !=. Derive applies +, -, * or / with a finite scalar. Moving adds a rolling mean. Select and rename reshape the table. Fit and summary append records to a report. Write serializes CSV, TSV or JSON according to its destination extension. Report writes JSON for the analysis accumulated at that point.

A dataflow has at most 64 steps. Paths resolve inside the workspace. Symlinks may resolve to an authorized in-workspace location. Host operations reject existing output files and avoid exposing partly written records. The CLI writes structured JSON to standard output so host programs can consume it. A failed stage reports a source line when it has one. The host runner executes the typed operations against local files.

Host workflows are intended for a workspace controlled by the process running VAY. Output parent directories must already exist and support hard links on the workspace filesystem. Each output is published as a complete file. If publishing a later output fails, the runner attempts to remove outputs it published during that run.

## Verification

Run `npm test` for library, compiler and host tests. To exercise the analytics panel, build the Spectra sample and run the Chromium fixture with its compiled HTML path.

```sh
XNY_BROWSER=/usr/bin/chromium node tests/analysis-browser.mjs /path/to/Spectra/dist/spectra.html
```
