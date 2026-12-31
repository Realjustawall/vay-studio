param($OutDir="$env:TEMP/Native",$Core="$PSScriptRoot/../../vay-repo/VAY/dist/CoreQA/infinity/frozen.exe",$Database="$env:TEMP/vay-db.exe")
$ErrorActionPreference='Stop'
New-Item -ItemType Directory -Force "$OutDir/Examples" | Out-Null
$icon=(Resolve-Path "$PSScriptRoot/../scripts/studio.ico").Path.Replace('\','/')
$font=(Resolve-Path "$PSScriptRoot/codicon.ttf").Path.Replace('\','/')
$notice=(Resolve-Path "$PSScriptRoot/Codicons-NOTICE.txt").Path.Replace('\','/')
Copy-Item $notice $OutDir
@("1 ICON ""$icon""","2 RCDATA ""$font""","3 RCDATA ""$notice""") | Set-Content "$env:TEMP/studio.rc" -Encoding ascii
windres "$env:TEMP/studio.rc" -o "$env:TEMP/studio.o"
if($LASTEXITCODE){throw 'Icon failed'}
dlltool -d "$PSScriptRoot/studio-sqlite.def" -l "$env:TEMP/studio-sqlite.a"
if($LASTEXITCODE){throw 'Windows SQLite import failed'}
g++ -std=c++17 -static -s -Os -municode -mwindows "$PSScriptRoot/studio.cpp" "$env:TEMP/studio.o" -o "$OutDir/VayStudio.exe" -lcomdlg32 -lshell32 -lgdi32 -luser32 -ldwmapi -luxtheme -lole32 -luuid "$env:TEMP/studio-sqlite.a"
if($LASTEXITCODE){throw 'Studio failed'}
if((Get-FileHash $Core).Hash -ne 'E75DF0673BB996A963D62AFD4D228B628252F9CC18D7EF58879BF0C358680304'){throw 'Unverified VAY core'}
Copy-Item $Core "$OutDir/vay.exe"
Copy-Item $Database "$OutDir/vay-db.exe"
Copy-Item "$PSScriptRoot/ultimate.py" $OutDir
$docs="$PSScriptRoot/../../vay-repo/VAY/docs"
foreach($name in 'surface2.json','surface-design.md','hypercore.md','infinity.md'){Copy-Item "$docs/$name" $OutDir}
Get-FileHash "$OutDir/vay.exe","$OutDir/*.md","$OutDir/surface2.json" | ForEach-Object { [ordered]@{name=(Split-Path $_.Path -Leaf);sha256=$_.Hash} } | ConvertTo-Json | Set-Content "$OutDir/core-lock.json" -Encoding ascii
if(!(Test-Path "$OutDir/Examples/covers.png")){Copy-Item "$PSScriptRoot/../../vay-repo/VAY/examples/covers.png" "$OutDir/Examples"}
foreach($sample in 'counter','calculator','meridian','solstice','orbit','ui-components','hello','lab','music','kits'){
 if(!(Test-Path "$OutDir/Examples/$sample.vay")){Copy-Item "$PSScriptRoot/../../vay-repo/VAY/examples/$sample.vay" "$OutDir/Examples"}
}


Copy-Item "$PSScriptRoot/pixel.py","$PSScriptRoot/pixel-ocr.ps1" $OutDir
