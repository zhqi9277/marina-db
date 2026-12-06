!include "nsDialogs.nsh"
!include "LogicLib.nsh"

Var MarinaDataDirDialog
Var MarinaDataDirText
Var MarinaDataDir

!macro customPageAfterChangeDir
  Page custom MarinaDataDirPageCreate MarinaDataDirPageLeave
!macroend

Function MarinaDataDirPageCreate
  StrCpy $MarinaDataDir "$LOCALAPPDATA\Marina"
  IfFileExists "D:\*.*" 0 +2
    StrCpy $MarinaDataDir "D:\Marina"

  nsDialogs::Create 1018
  Pop $MarinaDataDirDialog
  ${If} $MarinaDataDirDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 24u "选择数据目录（数据库文件和备份会保存在这里）"
  Pop $0
  ${NSD_CreateDirRequest} 0 30u 100% 14u
  Pop $MarinaDataDirText
  ${NSD_SetText} $MarinaDataDirText "$MarinaDataDir"

  nsDialogs::Show
FunctionEnd

Function MarinaDataDirPageLeave
  ${NSD_GetText} $MarinaDataDirText $MarinaDataDir
FunctionEnd

!macro customInstall
  CreateDirectory "$MarinaDataDir"
  FileOpen $0 "$INSTDIR\resources\data-dir.txt" w
  FileWrite $0 "$MarinaDataDir"
  FileClose $0
!macroend
