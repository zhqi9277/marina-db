!include "nsDialogs.nsh"
!include "LogicLib.nsh"

# 卸载器也会编译这份脚本，但不会插入自定义页面；不加保护会让页面函数变成
# 未引用函数，makensis 以 warning 6010 报出，而打包器默认把告警当错误。
!ifndef BUILD_UNINSTALLER

Var MarinaDataDirDialog
Var MarinaDataDirText
Var MarinaDataDir

!macro customPageAfterChangeDir
  Page custom MarinaDataDirPageCreate MarinaDataDirPageLeave
!macroend

Function MarinaDataDirPageCreate
  ; keep the directory chosen by a previous install instead of resetting it
  StrCpy $MarinaDataDir ""
  ${If} ${FileExists} "$INSTDIR\resources\data-dir.txt"
    FileOpen $0 "$INSTDIR\resources\data-dir.txt" r
    FileRead $0 $MarinaDataDir
    FileClose $0
  ${EndIf}

  ${If} $MarinaDataDir == ""
    StrCpy $MarinaDataDir "$LOCALAPPDATA\Marina"
    IfFileExists "D:\*.*" 0 +2
      StrCpy $MarinaDataDir "D:\Marina"
  ${EndIf}

  nsDialogs::Create 1018
  Pop $MarinaDataDirDialog
  ${If} $MarinaDataDirDialog == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 24u "数据库文件和备份保存在这里，路径可以直接编辑；建议保留末尾的 Marina 文件夹。"
  Pop $0
  ; NSD_Create* 直接展开成 nsDialogs::CreateControl，最后一个参数是控件文字，
  ; 少传它插件就会返回 error，控件不会出现。
  ${NSD_CreateDirRequest} 0 30u 100% 14u "$MarinaDataDir"
  Pop $MarinaDataDirText

  nsDialogs::Show
FunctionEnd

Function MarinaDataDirPageLeave
  ${NSD_GetText} $MarinaDataDirText $MarinaDataDir
  ${If} $MarinaDataDir == ""
    StrCpy $MarinaDataDir "$LOCALAPPDATA\Marina"
  ${EndIf}
FunctionEnd

!endif

!macro customInstall
  CreateDirectory "$MarinaDataDir"
  FileOpen $0 "$INSTDIR\resources\data-dir.txt" w
  FileWrite $0 "$MarinaDataDir"
  FileClose $0
!macroend
