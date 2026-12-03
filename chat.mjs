const OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";
const CHAT_URL = "https://api.giga.chat/v1/chat/completions";
const headers = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
const response = (statusCode, body) => ({statusCode,headers,body:JSON.stringify(body)});

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") return {statusCode:204,headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST, OPTIONS"},body:""};
  if (event.httpMethod !== "POST") return response(405,{error:"Метод не поддерживается. Используй POST."});
  let input;
  try { input = JSON.parse(event.body || "{}"); } catch { return response(400,{error:"Некорректный формат запроса."}); }
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message) return response(400,{error:"Пустое сообщение."});
  if (message.length > 4000) return response(413,{error:"Сообщение слишком длинное (максимум 4000 символов)."});

  // Use the full Authorization Key from GigaChat Studio as-is.
  // For legacy Netlify variables, build Basic credentials from Client ID + Client Secret.
  let authorizationKey = process.env.GIGACHAT_AUTH_KEY || process.env.GIGACHAT_API_KEY || "";
  if (!authorizationKey && process.env.GIGACHAT_CLIENT_ID && process.env.GIGACHAT_CLIENT_SECRET) {
    authorizationKey = Buffer.from(`${process.env.GIGACHAT_CLIENT_ID}:${process.env.GIGACHAT_CLIENT_SECRET}`).toString("base64");
  }
  if (!authorizationKey) return response(500,{error:"Не найден GIGACHAT_AUTH_KEY. Добавь Authorization Key в переменные Netlify."});

  try {
    const oauth = await fetch(OAUTH_URL,{method:"POST",headers:{"Authorization":`Basic ${authorizationKey}`,"RqUID":crypto.randomUUID(),"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json","User-Agent":"VladimirAssistant/1.0"},body:new URLSearchParams({scope:process.env.GIGACHAT_SCOPE || "GIGACHAT_API_PERS"}),signal:AbortSignal.timeout(20000)});
    const token = await oauth.json().catch(()=>({}));
    if (!oauth.ok || !token.access_token) {
      console.error("GigaChat OAuth failed",oauth.status,token);
      return response(502,{error:`GigaChat не выдал токен (HTTP ${oauth.status}). Проверь Authorization Key и scope.`});
    }
    const completion = await fetch(CHAT_URL,{method:"POST",headers:{"Authorization":`Bearer ${token.access_token}`,"Content-Type":"application/json","Accept":"application/json","User-Agent":"VladimirAssistant/1.0"},body:JSON.stringify({model:process.env.GIGACHAT_MODEL || "GigaChat",messages:[{role:"system",content:"Ты Владимир — персональный помощник. Отвечай на русском языке, дружелюбно, ясно и по делу. Твой стиль — спокойный, уверенный и выразительный, как у хорошего радиоведущего."},{role:"user",content:message}],temperature:0.7,max_tokens:1200,stream:false}),signal:AbortSignal.timeout(45000)});
    const result = await completion.json().catch(()=>({}));
    if (!completion.ok) {
      console.error("GigaChat completion failed",completion.status,result);
      return response(502,{error:`Ошибка GigaChat (HTTP ${completion.status}). Проверь доступ к модели и настройки проекта.`});
    }
    const reply = result.choices?.[0]?.message?.content?.trim();
    if (!reply) return response(502,{error:"GigaChat вернул пустой ответ."});
    return response(200,{reply});
  } catch (error) {
    console.error("Vladimir function error",error);
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return response(502,{error:timeout ? "GigaChat не ответил вовремя. Попробуй ещё раз." : "Не удалось подключиться к GigaChat. Проверь сеть и настройки."});
  }
}
