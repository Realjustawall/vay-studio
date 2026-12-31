# Native analytics components

Use this Win64-only Ui profile for sales dashboards with embedded sample data. Rebuild the compiler with native/direct/build.ps1 and use its TEMP/vay.exe. Do not send this profile to the web compiler or assume token or binary compatibility.

    @A.Cn{}
    Ui{"dashboard","home","Northstar","#6655E8"}
    Ui{"kpi","gross","Revenue","sum"}
    Ui{"trend","history","Daily sales","sum"}
    Ui{"donut","channels","Channels","sum"}
    Ui{"ledger","orders","Transactions","sum"}
    Ui{"sample","a","Studio","0|Retail|420"}
    Ui{"sample","b","Workshop","3|Online|155"}

Each Ui takes kind, unique ID, display label and binding. Use short labels, at most 96 UTF-8 bytes. Put dashboard first with a #RRGGBB light accent. Provide one to four kpi components bound to sum, count, average or max, one ledger and at least one sample. Optional trend and donut accept sum once each. Samples use age in days (0 through 29), channel (one to four distinct names, 32 bytes each) and whole USD (0 through 999999). Include a day-zero record for Start feed to update. Limit the entire program to 256 instructions. Never interpolate unescaped source.

Layout automatically flows cards into 1, 2 or 4 columns, stacks charts below 735 content pixels and replaces the sidebar below 980 window pixels. Theme selects dark or light tokens. Range and category changes animate over 240 ms. Text search, period and category drive one aggregate and sorted table. The donut shows shares before the category filter. Click a legend item or segment to toggle. Tab and Enter activate visible controls. Ctrl+F focuses search, Escape clears filters except the date range. Page Up and Page Down scroll.

Use diagnose, build to a new path, run --smoke and render --snapshot in an empty directory. Snapshot writes light.png, dark.png and narrow.png. Test empty results and mixed categories. Keep production financial records out of embedded sample binaries. No network, storage, arbitrary callbacks or custom layouts in this profile.
