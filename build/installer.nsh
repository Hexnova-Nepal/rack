; Rack's additions to the installer that electron-builder makes.

; Uninstalling Rack also takes it out of the programs Windows starts when you sign in.
; An update runs the old uninstaller too, so this is skipped then: the setting stays as you left it.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "app.rack.launcher"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "app.rack.launcher"
  ${endIf}
!macroend
