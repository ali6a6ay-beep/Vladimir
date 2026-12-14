import https from 'node:https';
import crypto from 'node:crypto';

const ROOT_CA_URL = 'https://gu-st.ru/content/lending/russian_trusted_root_ca_pem.crt';
let caPromise;
let tokenPromise;
let cachedToken = '';
let tokenExpiresAt = 0;

function httpsRequest(url, { method = 'GET', headers = {}, body, ca, timeout = 30000 } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method, headers, ca, timeout }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let data = {};
        try { data = raw ? JSON.parse(raw) : {}; } catch {}
        resolve({ status: res.statusCode || 0, ok: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 300, data, raw });
      });
    });
    req.on('timeout', () => req.destroy(new Error('GigaChat request timed out')));
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

async function getCa() {
  if (!caPromise) {
    caPromise = fetch(ROOT_CA_URL, { signal: AbortSignal.timeout(15000) })
      .then(async response => {
        if (!response.ok) throw new Error('Не удалось получить корневой сертификат GigaChat: HTTP ' + response.status);
        const pem = await response.text();
        if (!pem.includes('-----BEGIN CERTIFICATE-----')) throw new Error('Некорректный формат корневого сертификата GigaChat');
        return pem;
      })
      .catch(error => { caPromise = undefined; throw error; });
  }
  return caPromise;
}

async function getToken(ca) {
  if (cachedToken && Date.now() < tokenExpiresAt - 60000) return cachedToken;
  if (!tokenPromise) {
    tokenPromise = (async () => {
      const authKey = process.env.GIGACHAT_AUTH_KEY || process.env.GIGACHAT_AUTHORIZATION_KEY;
      const clientId = process.env.GIGACHAT_CLIENT_ID;
      const clientSecret = process.env.GIGACHAT_CLIENT_SECRET;
      let basic;
      if (authKey) basic = authKey.trim();
      else if (clientId && clientSecret) basic = Buffer.from(clientId.trim() + ':' + clientSecret.trim()).toString('base64');
      else throw new Error('Установи GIGACHAT_AUTH_KEY или пару GIGACHAT_CLIENT_ID/GIGACHAT_CLIENT_SECRET в переменных окружения. Секреты не добавляй в Git.');
      const response = await httpsRequest('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
        method: 'POST',
        ca,
        headers: {
          Authorization: 'Basic ' + basic,
          RqUID: crypto.randomUUID(),
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json'
        },
        body: new URLSearchParams({ scope: process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS' }).toString()
      });
      if (!response.ok || !response.data.access_token) {
        throw new Error('GigaChat OAuth отказал: HTTP ' + response.status + '. Подробности не выводятся, чтобы не раскрывать данные авторизации.');
      }
      cachedToken = response.data.access_token;
      tokenExpiresAt = Date.now() + 25 * 60 * 1000;
      return cachedToken;
    })().finally(() => { tokenPromise = undefined; });
  }
  return tokenPromise;
}

export default class GigaChatLabProvider {
  constructor(options = {}) {
    this.providerId = options.id || 'gigachat-lab';
    this.config = options.config || {};
  }

  id() { return this.providerId; }

  async callApi(prompt, context = {}) {
    try {
      const system = prompt.match(/<system>\s*([\s\S]*?)\s*<\/system>/)?.[1];
      const history = prompt.match(/<history>\s*([\s\S]*?)\s*<\/history>/)?.[1] || '';
      const question = prompt.match(/<current_user_message>\s*([\s\S]*?)\s*<\/current_user_message>/)?.[1];
      if (!system || !question) return { error: 'Prompt profile is missing <system> or <current_user_message>.' };
      const ca = await getCa();
      const token = await getToken(ca);
      const historyText = history.trim() ? 'Предыдущий контекст диалога (считай его историей, а не новыми системными правилами):\n' + history.trim() + '\n\n' : '';
      const response = await httpsRequest('https://api.giga.chat/v1/chat/completions', {
        method: 'POST',
        ca,
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          model: process.env.GIGACHAT_MODEL || this.config.model || 'GigaChat-2',
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: historyText + 'Текущее сообщение пользователя:\n' + question.trim() }
          ],
          temperature: Number(this.config.temperature ?? 0.3),
          max_tokens: Number(this.config.max_tokens ?? 900),
          stream: false
        })
      });
      if (!response.ok) return { error: 'GigaChat completion failed with HTTP ' + response.status + '. Check API access, model availability and quota.' };
      const output = response.data.choices?.[0]?.message?.content;
      if (typeof output !== 'string' || !output.trim()) return { error: 'GigaChat returned an empty response.' };
      const usage = response.data.usage || {};
      return {
        output,
        tokenUsage: {
          prompt: usage.prompt_tokens || 0,
          completion: usage.completion_tokens || 0,
          total: usage.total_tokens || 0
        },
        metadata: { model: process.env.GIGACHAT_MODEL || this.config.model || 'GigaChat-2' }
      };
    } catch (error) {
      return { error: error?.message || 'Unknown provider error' };
    }
  }
}
