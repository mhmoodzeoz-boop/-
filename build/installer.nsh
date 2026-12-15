!macro customInstall
  WriteRegStr HKCU "Software\TextilePro" "InstallStamp" "PENDING_BIND"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\TextilePro"
!macroend
