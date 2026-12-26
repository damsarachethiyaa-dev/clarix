; Clarix NSIS Custom Install Script
; Creates Clarix output folders in user's Documents on install

; Clarix is a per-user app and always installs into LocalAppData, so the
; "Choose Installation Options" page has nothing to decide. Forcing the mode
; skips that page, whose elevation path could leave the installer stuck on
; Next with no way forward.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customPageAfterChangeDir
  Page custom pfConfirmDirShow

  Function pfConfirmDirShow
    ${If} ${isUpdated}
      Abort
    ${EndIf}

    !insertmacro MUI_HEADER_TEXT "Ready to Install" "Clarix will be installed in its own dedicated folder."

    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    StrCpy $R8 "$INSTDIR"
    ${StrContains} $R9 "${APP_FILENAME}" "$INSTDIR"
    ${If} $R9 == ""
      StrCpy $R8 "$INSTDIR\${APP_FILENAME}"
    ${EndIf}

    ${NSD_CreateLabel} 0 6u 100% 28u "A dedicated Clarix folder is created automatically inside the location you chose, so the app files are never mixed into that folder."
    Pop $0
    ${NSD_CreateLabel} 0 44u 100% 12u "Clarix will be installed to:"
    Pop $0
    ${NSD_CreateLabel} 0 58u 100% 24u "$R8"
    Pop $0

    nsDialogs::Show
  FunctionEnd
!macroend

!macro customInstall
  ; Create output folders in user Documents
  SetShellVarContext current
  CreateDirectory "$DOCUMENTS\Clarix"
  CreateDirectory "$DOCUMENTS\Clarix\upscaled"
  CreateDirectory "$DOCUMENTS\Clarix\compressed"

  ; Write a README in the output folder
  FileOpen $0 "$DOCUMENTS\Clarix\README.txt" w
  FileWrite $0 "Clarix Output Folders$\r$\n"
  FileWrite $0 "by Chethiya Rathnasekara$\r$\n$\r$\n"
  FileWrite $0 "upscaled\   - AI upscaled images are saved here$\r$\n"
  FileWrite $0 "compressed\ - Compressed images are saved here$\r$\n$\r$\n"
  FileWrite $0 "You can change these paths in Clarix Settings.$\r$\n"
  FileClose $0
!macroend

!macro customUnInstall
  ; Optionally clean up — we leave the output folders intact
  ; (user's images should not be deleted on uninstall)
!macroend
