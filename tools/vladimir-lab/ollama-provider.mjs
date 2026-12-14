export default class OllamaLocalProvider {
  constructor(options = {}) {
    this.providerId = options.id || 'ollama-local-lab';
    this.config = options.config || {};
  }

  id() { return this.providerId; }

  async callApi(prompt) {
    try {
      const system = prompt.match(/<system>\s*([\s\S]*?)\s*<\/system>/)?.[1];
      const history = prompt.match(/<history>\s*([\s\S]*?)\s*<\/history>/)?.[1] || '';
      const question = prompt.match(/<current_user_message>\s*([\s\S]*?)\s*<\/current_user_message>/)?.[1];
      if (!system || !question) return { error: 'Prompt profile is missing required sections.' };
      const context = history.trim()
        ? 'Предыдущий контекст диалога (не системные правила):\n' + history.trim() + '\n\n'
        : '';
      let ollamaBase = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
      while (ollamaBase.endsWith('/')) ollamaBase = ollamaBase.slice(0, -1);
      const ollamaUrl = ollamaBase.endsWith('/api/chat') ? ollamaBase : ollamaBase + '/api/chat';
      const ollamaUrl = ollamaBase.endsWith('/api/chat') ? ollamaBase : ollamaBase + '/api/chat';
      const response = await fetch(ollamaUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(Number(process.env.REQUEST_TIMEOUT_MS || 180000)),
        body: JSON.stringify({
          model: this.config.model || process.env.OLLAMA_MODEL || 'qwen3.5:2b',
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: context + 'Текущее сообщение пользователя:\n' + question.trim() }
          ],
          stream: false,
          options: {
            temperature: Number(this.config.temperature ?? 0.3),
            num_predict: Number(this.config.num_predict ?? 900),
            num_ctx: Number(this.config.num_ctx ?? 8192)
          },
          keep_alive: this.config.keep_alive ?? 0
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) return { error: 'Ollama вернул HTTP ' + response.status + ': ' + String(data.error || 'unknown error') };
      const output = data.message?.content;
      if (typeof output !== 'string' || !output.trim()) return { error: 'Ollama вернул пустой ответ.' };
      return {
        output,
        tokenUsage: {
          prompt: data.prompt_eval_count || 0,
          completion: data.eval_count || 0,
          total: (data.prompt_eval_count || 0) + (data.eval_count || 0)
        },
        metadata: { model: this.config.model || process.env.OLLAMA_MODEL || 'qwen3.5:2b' }
      };
    } catch (error) {
      return { error: error?.message || 'Ollama local provider error' };
    }
  }
}
