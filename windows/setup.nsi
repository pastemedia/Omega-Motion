Unicode True
Name "Omega Motion"
OutFile "../dist/OmegaMotion-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Omega Motion"
Icon "icon.ico"
UninstallIcon "icon.ico"
SetCompressor /SOLID zlib
Page license
LicenseData "../LICENSE"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section "Omega Motion"
  SetOutPath "$INSTDIR"
  File "../dist/OmegaMotion.exe"
  File "../LICENSE"
  File "../THIRD_PARTY.md"
  File "../README.md"
  File "../CHANGELOG.md"
  File "GO-LICENSE"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Omega Motion.lnk" "$INSTDIR\OmegaMotion.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaMotion" "DisplayName" "Omega Motion"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaMotion" "DisplayVersion" "5.0.0-preview.1"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaMotion" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Omega Motion.lnk"
  Delete "$INSTDIR\OmegaMotion.exe"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\README.md"
  Delete "$INSTDIR\THIRD_PARTY.md"
  Delete "$INSTDIR\CHANGELOG.md"
  Delete "$INSTDIR\GO-LICENSE"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaMotion"
SectionEnd
