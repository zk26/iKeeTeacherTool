; iKeeTeacherTool 自定义 NSIS 脚本
; 卸载结束时询问用户是否一并删除全部本地数据

; 安装器/卸载器显示“细节”日志区域
ShowInstDetails show
ShowUnInstDetails show

!macro customHeader
!ifndef BUILD_UNINSTALLER
Function preserveLegacyData
  Pop $R6
  StrCmp $R6 "" done
  IfFileExists "$R6\data\*.*" 0 done

  !insertmacro _CHECK_APP_RUNNING
  CreateDirectory "$APPDATA\${APP_PACKAGE_NAME}"
  ClearErrors
  GetTempFileName $R7 "$APPDATA\${APP_PACKAGE_NAME}"
  IfErrors failed
  Delete "$R7"
  CreateDirectory "$R7"
  IfErrors failed
  ClearErrors
  ExecWait '"$SYSDIR\robocopy.exe" "$R6\data" "$R7" /E /XJ /R:0 /W:0 /NP /NFL /NDL /NJH /NJS' $R8
  IfErrors failed
  IntCmp $R8 8 failed +1 failed
  IfFileExists "$APPDATA\${APP_FILENAME}\data\." existing
  Rename "$R7" "$APPDATA\${APP_FILENAME}\data"
  IfErrors failed
  Return

  existing:
    RMDir /r "$R7"
    Return

  failed:
    MessageBox MB_OK|MB_ICONSTOP "无法备份旧版数据，安装已停止。" /SD IDOK
    SetErrorLevel 2
    Quit

  done:
FunctionEnd
!endif
!macroend

!macro customInit
  StrCpy $R6 $INSTDIR
  Push $R6
  Call preserveLegacyData
  SetShellVarContext current
  ReadRegStr $R6 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
  Push $R6
  Call preserveLegacyData
  ReadRegStr $R6 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
  Push $R6
  Call preserveLegacyData
  ${If} $installMode == "all"
    SetShellVarContext all
  ${EndIf}
!macroend

!macro customUnInstall
  ${If} $installMode == "all"
    SetShellVarContext current
  ${EndIf}

  StrCpy $R1 ""
  IfFileExists "$APPDATA\${APP_FILENAME}\*.*" 0 +2
    StrCpy $R1 "$APPDATA\${APP_FILENAME}"
  !ifdef APP_PRODUCT_FILENAME
    IfFileExists "$APPDATA\${APP_PRODUCT_FILENAME}\*.*" 0 +2
      StrCpy $R1 "$APPDATA\${APP_PRODUCT_FILENAME}"
  !endif
  !ifdef APP_PACKAGE_NAME
    IfFileExists "$APPDATA\${APP_PACKAGE_NAME}\*.*" 0 +2
      StrCpy $R1 "$APPDATA\${APP_PACKAGE_NAME}"
  !endif

  ${IfNot} ${isUpdated}
  ${AndIf} $R1 != ""
    MessageBox MB_YESNO|MB_ICONQUESTION "是否同时删除全部本地数据？$\r$\n$\r$\n将删除：班级、学生名册、考勤、成绩、课表、作业、座位表等全部内容，删除后无法恢复。$\r$\n$\r$\n选择「否」将保留数据，重新安装后可直接继续使用。" /SD IDNO IDNO keepData
    RMDir /r "$APPDATA\${APP_FILENAME}"
    !ifdef APP_PRODUCT_FILENAME
      RMDir /r "$APPDATA\${APP_PRODUCT_FILENAME}"
    !endif
    !ifdef APP_PACKAGE_NAME
      RMDir /r "$APPDATA\${APP_PACKAGE_NAME}"
    !endif
    keepData:
  ${EndIf}

  ${If} $installMode == "all"
    SetShellVarContext all
  ${EndIf}
!macroend
