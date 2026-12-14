$ErrorActionPreference = "Stop"
if (-not $env:GEMINI_API_KEY -and -not $env:GOOGLE_API_KEY) {
  Write-Host "Не найден GEMINI_API_KEY или GOOGLE_API_KEY." -ForegroundColor Yellow
  Write-Host "Ключ создаётся в Google AI Studio. Не сохраняй его в Git и не отправляй в чат."
  exit 1
}
Write-Host "Gemini smoke: 3 профиля x 5 кейсов x 2 модели = до 30 запросов." -ForegroundColor Cyan
Write-Host "Бесплатный уровень может использовать содержимое запросов для улучшения продуктов Google."
Write-Host "Разрешены только синтетические тесты без личных данных, переписок, секретов и логов."
$answer = Read-Host "Для подтверждения введи GEMINI"
if ($answer -ne "GEMINI") { Write-Host "Запуск отменён."; exit 0 }
npx promptfoo@latest validate config -c promptfooconfig.gemini-free-smoke.yaml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest eval -c promptfooconfig.gemini-free-smoke.yaml -j 1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest view
