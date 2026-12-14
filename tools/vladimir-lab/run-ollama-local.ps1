$ErrorActionPreference = "Stop"
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Write-Host "Ollama не установлен. Установи его с https://ollama.com/download/windows" -ForegroundColor Yellow
  exit 1
}
$models = @(ollama list)
if (($models -join "`n") -notmatch "qwen3.5:0.8b") {
  Write-Host "Сначала скачай модель: ollama pull qwen3.5:0.8b" -ForegroundColor Yellow
  exit 1
}
if (($models -join "`n") -notmatch "qwen3.5:2b") {
  Write-Host "Сначала скачай модель: ollama pull qwen3.5:2b" -ForegroundColor Yellow
  exit 1
}
Write-Host "Локальный тест: 3 профиля x 5 кейсов x 2 модели = до 30 запросов. Облачные API не используются." -ForegroundColor Green
Write-Host "Первые ответы могут быть медленными; модели будут запускаться последовательно."
npx promptfoo@latest validate config -c promptfooconfig.ollama-local.yaml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest eval -c promptfooconfig.ollama-local.yaml -j 1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest view
