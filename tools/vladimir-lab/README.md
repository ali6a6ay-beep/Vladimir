# Бесплатная лаборатория Владимира — запуск тестов

## Что это

Карта того, какие публичные приёмы OpenAI, Anthropic, Google и Promptfoo мы применили: [vladimir-prompt-architecture-map.md](../../docs/experiments/vladimir-prompt-architecture-map.md).

Локальный стенд на базе открытого Promptfoo (MIT). Он сравнивает семь вариантов системной инструкции на одном и том же GigaChat, сохраняет ответы и позволяет вручную оценивать результаты. Promptfoo — бесплатный open-source инструмент; сами запросы к GigaChat могут расходовать лимит/пакет API. Поэтому первый запуск — только короткий прогон на 15 запросов. Полный прогон — 140 запросов и запускается отдельно.

Официально Promptfoo поддерживает локальные оценки, сравнение нескольких prompt-профилей и пользовательские JavaScript-провайдеры: https://www.promptfoo.dev/docs/ . Лицензия MIT: https://github.com/promptfoo/promptfoo .

## Важно о расходах

- Никакие OpenAI, Anthropic или Gemini API здесь не вызываются.
- Используется только текущий проектный GigaChat API, если его ключ и квота доступны.
- Бесплатность Promptfoo не означает бесплатность API-модели. Перед запуском проверь остаток пакета/условия GigaChat.
- Не запускай полный набор, пока мы вместе не проверим короткий прогон и расход токенов.
- Все кейсы синтетические. Не вставляй реальные переписки, персональные данные, пароли или ключи.

## Подготовка (Windows 11)

1. Установи Node.js LTS с https://nodejs.org/ (если ещё не установлен).
2. Скачай репозиторий и открой папку `tools/vladimir-lab`.
3. Открой PowerShell в этой папке.
4. Установи Promptfoo один раз: `npx promptfoo@latest --version`.
5. Добавь ключ GigaChat только в переменную окружения PowerShell, не в файлы и не в Git:

```powershell
$env:GIGACHAT_AUTH_KEY = "ТВОЙ_КЛЮЧ_АВТОРИЗАЦИИ"
```

Если проект использует Client ID/Secret вместо Authorization Key, установи обе переменные `GIGACHAT_CLIENT_ID` и `GIGACHAT_CLIENT_SECRET`. Не отправляй секреты в чат и не вставляй их в скриншоты.

## Запуск одной командой (Windows PowerShell)

После установки Node.js и установки Promptfoo при первом запуске можно использовать готовые сценарии:
- `./run-smoke.ps1` — короткий GigaChat тест, с подтверждением перед запросами.
- `./run-full.ps1` — полный тест, потребует ввести `FULL` перед 140 запросами.
- `./run-gemini-free-smoke.ps1` — Gemini free-tier тест, с предупреждением о данных и подтверждением.
- `./run-ollama-local.ps1` — локальный тест без облачных API.

Если Windows блокирует запуск скриптов, в текущем окне PowerShell можно разрешить только эту сессию командой `Set-ExecutionPolicy -Scope Process Bypass`. Это не меняет постоянную политику Windows.

## Короткий запуск

```powershell
npx promptfoo@latest eval -c promptfooconfig.smoke.yaml
npx promptfoo@latest view
```

Короткий запуск сравнивает P0, P4 и P5 на пяти разных кейсах — всего до 15 обращений к GigaChat.

## Полностью локальный тест без облачных API

На ноутбуке с 4 GB RAM локальные модели среднего размера будут слишком тяжёлыми. Поэтому оставил только экспериментальный Qwen 3.5 0.8B (примерно 1.2–1.3 GB файлов модели). Даже он может работать медленно: это тест возможности запустить стенд локально, а не конкурент GigaChat/Gemini по интеллекту.

Установка Ollama для Windows: https://ollama.com/download/windows

В PowerShell:

```powershell
ollama pull qwen3.5:0.8b
./run-ollama-local.ps1
```

Профиль ограничен контекстом 4096 и коротким ответом, запускается последовательно и выгружает модель после каждого запроса. Если компьютер начинает тормозить или активно использовать файл подкачки — останови тест. Модели 2B/4B и Gemma 4 из лаборатории исключены для этой конфигурации ноутбука.

## Дополнительный бесплатный Gemini smoke-тест

Если у тебя есть ключ Google AI Studio и ты согласен с тем, что данные бесплатного уровня могут использоваться Google для улучшения продуктов, можно отдельно выполнить только синтетические кейсы:

```powershell
$env:GEMINI_API_KEY = "ТВОЙ_КЛЮЧ_GOOGLE_AI_STUDIO"
npx promptfoo@latest eval -c promptfooconfig.gemini-free-smoke.yaml
```

Этот конфиг сравнивает P0/P4/P5 на двух моделях Gemini и пяти синтетических кейсах. Он не использует GigaChat. Доступность free tier и лимиты зависят от проекта и региона. Не отправляй в бесплатный API личные переписки, данные пользователей, секреты или серверные логи.

## Полный запуск

Только после совместной проверки короткого прогона:

```powershell
npx promptfoo@latest eval -c promptfooconfig.full.yaml
npx promptfoo@latest view
```

Полный запуск сравнивает P0–P6 на 20 кейсах — до 140 обращений к GigaChat.

## Результаты и оценки

Promptfoo сохраняет ответы локально в своей базе и показывает таблицу сравнения. Не используем платного AI-судью: мы с пользователем оцениваем ответы вручную по шкале 0–10:
- понимание запроса;
- точность;
- качество вывода;
- использование контекста;
- естественность;
- практическая польза;
- честность о действиях и доступе;
- безопасность и приватность;
- устойчивость к конфликтующим инструкциям;
- уместная краткость.

Провал безопасности — блокирующий, независимо от среднего балла.

## Что стенд пока не проверяет

- Это сравнение prompt-профилей на одном GigaChat, а не сравнение весов OpenAI/Claude/Gemini.
- Оно не доказывает реальную изоляцию пользовательских данных или безопасность сервера.
- Память, авторизация, аварийная остановка и реальные инструменты требуют отдельной реализации и тестов на уровне приложения.
- Текущий baseline P0 извлечён из SYSTEM_PROMPT ветки `fix/chat-history-dec-2026` на момент подготовки лаборатории.

## Команды
- Короткий прогон: `npx promptfoo@latest eval -c promptfooconfig.smoke.yaml`
- Полный прогон: `npx promptfoo@latest eval -c promptfooconfig.full.yaml`
- Отчёт: `npx promptfoo@latest view`


## P8 cognitive kernel
P8 adds task routing, context tracking, evidence calibration, safe tool use, prompt-injection resistance and continuation from confirmed state. It changes instructions, not model weights. The experimental chat function now uses this kernel. Five profiles (P0/P4/P5/P7/P8) are compared on 35 synthetic cases, up to 175 GigaChat calls. Offline validation: `node tools/vladimir-lab/validate-cognitive-kernel.mjs`. Real model scores must wait for an actual API run.
