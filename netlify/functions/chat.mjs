let cachedToken = null;
let tokenExpiresAt = 0;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;

  // New GigaChat Studio projects provide one Authorization Key.
  // Older projects may still have separate Client ID and Client Secret.
  const authorizationKey = process.env.GIGACHAT_AUTH_KEY || process.env.GIGACHAT_AUTHORIZATION_KEY;
  const clientId = process.env.GIGACHAT_CLIENT_ID;
  const clientSecret = process.env.GIGACHAT_CLIENT_SECRET;
  let basic;
  if (authorizationKey) {
    basic = authorizationKey.trim();
  } else if (clientId && clientSecret) {
    basic = Buffer.from(`${clientId.trim()}:${clientSecret.trim()}`).toString('base64');
  } else if (clientId && !clientSecret) {
    // Compatibility: some setups stored the complete Authorization Key under this name.
    basic = clientId.trim();
  } else {
    throw new Error('В Netlify не найдены ключи GigaChat. Добавь GIGACHAT_AUTH_KEY (Authorization Key) либо обе переменные GIGACHAT_CLIENT_ID и GIGACHAT_CLIENT_SECRET.');
  }

  const tokenResponse = await fetch('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${basic}`,
      'RqUID': crypto.randomUUID(),
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json'
    },
    body: new URLSearchParams({ scope: process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS' }),
    signal: AbortSignal.timeout(20_000)
  });
  const tokenData = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenData.access_token) {
    console.error('GigaChat OAuth failed:', tokenResponse.status, tokenData);
    throw new Error(`GigaChat не принял ключ авторизации (HTTP ${tokenResponse.status}). Проверь ключ и scope в Netlify.`);
  }
  cachedToken = tokenData.access_token;
  tokenExpiresAt = Date.now() + Math.max(60, Number(tokenData.expires_in || 1800)) * 1000;
  return cachedToken;
}

export default async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (request.method !== 'POST') return json({ error: 'Разрешён только POST-запрос.' }, 405);

  try {
    const body = await request.json();
    const message = String(body.message || '').trim().slice(0, 8000);
    if (!message) return json({ error: 'Напиши сообщение Владимиру.' }, 400);

    const history = Array.isArray(body.history) ? body.history.slice(-12).map(item => ({
      role: item?.role === 'assistant' ? 'assistant' : 'user',
      content: String(item?.content || '').slice(0, 4000)
    })).filter(item => item.content) : [];

    const messages = [
      { role: 'system', content: 'Ты Владимир — личный голосовой помощник. Говори по-русски, дружелюбно, уверенно, спокойно и выразительно, как профессиональный радиоведущий. Отвечай естественно, ясно и по делу; текст должен хорошо звучать при озвучивании. Не используй Markdown-таблицы и чрезмерные списки в коротких голосовых ответах. Не выдумывай факты; если не уверен — скажи об этом.' },
      ...history,
      { role: 'user', content: message }
    ];

    const token = await getAccessToken();
    const apiResponse = await fetch('https://api.giga.chat/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        model: process.env.GIGACHAT_MODEL || 'GigaChat',
        messages,
        temperature: 0.7,
        max_tokens: 1200
      }),
      signal: AbortSignal.timeout(45_000)
    });
    const data = await apiResponse.json().catch(() => ({}));
    if (!apiResponse.ok) {
      console.error('GigaChat completion failed:', apiResponse.status, data);
      if (apiResponse.status === 401) { cachedToken = null; tokenExpiresAt = 0; }
      return json({ error: `Ошибка GigaChat (HTTP ${apiResponse.status}). Проверь доступ к модели и настройки проекта.` }, 502);
    }
    const reply = data.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) return json({ error: 'GigaChat вернул пустой ответ.' }, 502);
    return json({ reply: reply.trim() });
  } catch (error) {
    console.error('Vladimir function error:', error);
    const message = error?.name === 'TimeoutError'
      ? 'Сервис долго не отвечает. Попробуй ещё раз.'
      : (error?.message || 'Внутренняя ошибка сервера.');
    return json({ error: message }, 500);
  }
};
