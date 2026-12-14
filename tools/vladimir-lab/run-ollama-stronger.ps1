$ErrorActionPreference = "Stop"
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Write-Host "Ollama не установлен. Установи его с https://ollama.com/download/windows" -ForegroundColor Yellow
  exit 1
}
$models = @(ollama list)
$joined = $models -join "`n"
foreach ($model in @("qwen3.5:4b", "gemma4:e2b")) {
  if ($joined -notmatch [regex]::Escape($model)) {
    Write-Host "Сначала скачай модель: ollama pull $model" -ForegroundColor Yellow
    exit 1
  }
}
Write-Host "Тест двух более крупных локальных моделей: до 30 запросов, без облачных API." -ForegroundColor Green
Write-Host "Модели требуют больше RAM/диска; при нехватке памяти используй run-ollama-local.ps1."
npx promptfoo@latest validate config -c promptfooconfig.ollama-stronger.yaml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest eval -c promptfooconfig.ollama-stronger.yaml -j 1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx promptfoo@latest view
