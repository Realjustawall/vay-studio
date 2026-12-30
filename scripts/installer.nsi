Unicode true
!include "FileFunc.nsh"
Name "VAY Studio"
OutFile "${OUTPUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\VAY Studio"
RequestExecutionLevel user
SetCompressor zlib
BrandingText "VAY Studio 0.3.0"
Icon "studio.ico"
UninstallIcon "studio.ico"
Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Var SmokeTest

Function CheckInstallDirectory
  IfFileExists "$INSTDIR\vay-studio.install" safe
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*.*"
  IfErrors safe
  next:
    StrCmp $1 "." skip
    StrCmp $1 ".." skip
    FindClose $0
    Push "0"
    Return
  skip:
    ClearErrors
    FindNext $0 $1
    IfErrors closed next
  closed:
    FindClose $0
  safe:
    Push "1"
FunctionEnd

Function .onVerifyInstDir
  Call CheckInstallDirectory
  Pop $2
  StrCmp $2 "1" +2
  Abort
FunctionEnd

Section
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} "$R0" "/SMOKETEST" $SmokeTest
  IfErrors +2 0
  StrCpy $SmokeTest "1"
  Call CheckInstallDirectory
  Pop $2
  StrCmp $2 "1" install
  Abort "Choose a new, empty VAY Studio installation directory."
  install:
  SetOutPath "$INSTDIR"
  File /r /x ".toolchain" /x "*.p12" /x "*.keystore" "${PAYLOAD}\*"
  FileOpen $0 "$INSTDIR\vay-studio.install" w
  FileWrite $0 "VAY Studio 0.3.0"
  FileClose $0
  WriteUninstaller "$INSTDIR\Uninstall VAY Studio.exe"
  StrCmp $SmokeTest "1" done
  CreateDirectory "$SMPROGRAMS\VAY Studio"
  CreateShortcut "$SMPROGRAMS\VAY Studio\VAY Studio.lnk" "$INSTDIR\VAY Studio.exe"
  CreateShortcut "$SMPROGRAMS\VAY Studio\Uninstall.lnk" "$INSTDIR\Uninstall VAY Studio.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VAYStudio" "DisplayName" "VAY Studio"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VAYStudio" "DisplayVersion" "0.3.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VAYStudio" "UninstallString" '"$INSTDIR\Uninstall VAY Studio.exe"'
  done:
SectionEnd

Section "Uninstall"
  IfFileExists "$INSTDIR\vay-studio.install" 0 done
  Delete "$SMPROGRAMS\VAY Studio\VAY Studio.lnk"
  Delete "$SMPROGRAMS\VAY Studio\Uninstall.lnk"
  RMDir "$SMPROGRAMS\VAY Studio"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VAYStudio"
  RMDir /r "$INSTDIR\bin"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\policies"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\toolchain"
  Delete "$INSTDIR\VAY Studio.exe"
  Delete "$INSTDIR\VSCodium.exe"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\*.sig"
  Delete "$INSTDIR\START-HERE.md"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\ThirdPartyNotices.txt"
  Delete "$INSTDIR\vay-studio.install"
  Delete "$INSTDIR\Uninstall VAY Studio.exe"
  RMDir "$INSTDIR"
  done:
SectionEnd
