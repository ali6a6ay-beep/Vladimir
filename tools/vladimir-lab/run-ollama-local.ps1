$ErrorActionPreference = "Stop"
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Write-Host "Ollama не установлен. Установи его с https://ollama.com/download/windows" -ForegroundColor Yellow
  exit 1
}
$models = @(ollama list)
if (($models -join "`n") -notmatch "qwen3.5:0.8b") {
  Write-Host "Сначала скачай только лёгкую модель: ollama pull qwen3.5:0.8b" -ForegroundColor Yellow
  exit 1
}
Write-Host "Локальный smoke-тест: 3 профиля x 5 кейсов = до 15 запросов, без облачных API." -ForegroundColor Green
Write-Host "Используется компактная модель 0.8B. Даже она может работать медленно на ноутбуке с 4 GB RAM."
Write-Host "Если Windows начинает тормозить или активно использовать файл подкачки, останови тест."
npx promptfoo@latest validate config -c promptfooconfig.ollama-local.yaml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest eval -c promptfooconfig.ollama-local.yaml -j 1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest view
