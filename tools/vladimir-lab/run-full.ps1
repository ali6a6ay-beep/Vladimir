$ErrorActionPreference = "Stop"
if (-not $env:GIGACHAT_AUTH_KEY -and -not ($env:GIGACHAT_CLIENT_ID -and $env:GIGACHAT_CLIENT_SECRET)) {
  Write-Host "Не найдены GigaChat credentials в переменных окружения." -ForegroundColor Yellow
  exit 1
}
Write-Host "ПОЛНЫЙ тест: 7 профилей x 20 кейсов = до 140 запросов к GigaChat." -ForegroundColor Yellow
Write-Host "Это может израсходовать заметную часть доступной квоты/пакета."
$answer = Read-Host "Для подтверждения введи FULL"
if ($answer -ne "FULL") { Write-Host "Запуск отменён."; exit 0 }
npx promptfoo@latest validate config -c promptfooconfig.full.yaml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest eval -c promptfooconfig.full.yaml -j 1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest view
