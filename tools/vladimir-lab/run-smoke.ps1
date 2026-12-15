$ErrorActionPreference = "Stop"
if (-not $env:GIGACHAT_AUTH_KEY -and -not ($env:GIGACHAT_CLIENT_ID -and $env:GIGACHAT_CLIENT_SECRET)) {
  Write-Host "Не найдены GIGACHAT_AUTH_KEY или GIGACHAT_CLIENT_ID/GIGACHAT_CLIENT_SECRET." -ForegroundColor Yellow
  Write-Host "Установи их только в переменных окружения PowerShell. Не сохраняй ключ в файле и не отправляй в чат."
  exit 1
}
Write-Host "Короткий тест: 3 профиля x 5 кейсов = до 15 запросов к GigaChat." -ForegroundColor Cyan
Write-Host "Проверь доступный лимит/пакет GigaChat: запросы могут расходовать квоту."
$answer = Read-Host "Для запуска введи RUN"
if ($answer -ne "RUN") { Write-Host "Запуск отменён."; exit 0 }
npx promptfoo@latest validate config -c promptfooconfig.smoke.yaml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest eval -c promptfooconfig.smoke.yaml -j 1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest view
