@echo off
chcp 65001 >nul
cd /d "%~dp0\.."
echo ==========================================
echo   构建拾光集管理端桌面生产包 (standalone)
echo ==========================================
call npm run build
if %errorlevel% neq 0 (
  echo [失败] 构建未通过，请检查上方类型或编译错误。
  pause
  exit /b 1
)
echo [成功] 已生成 .next\standalone。
echo 启动生产包：运行 python launcher.py --prod
pause
