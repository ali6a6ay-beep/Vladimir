export default async (req) => {
  if (req.method !== "POST") {
    return Response.json(
      { error: "Используй POST-запрос" },
      { status: 405 }
    );
  }

  try {
    const apiKey = process.env.GIGACHAT_API_KEY;

    if (!apiKey) {
      throw new Error("Не найден GIGACHAT_API_KEY в Netlify");
    }

    const body = await req.json();
    const messages = Array.isArray(body.messages)
      ? body.messages
      : [
          {
            role: "user",
            content: String(body.message || "")
          }
        ];

    if (!messages.length) {
      return Response.json(
        { error: "Напиши сообщение Владимиру" },
        { status: 400 }
      );
    }

    const tokenResponse = await fetch(
      "https://ngw.devices.sberbank.ru:9443/api/v2/oauth",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
          "RqUID": crypto.randomUUID(),
          "Authorization": `Basic ${apiKey}`
        },
        body: "scope=GIGACHAT_API_PERS"
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      throw new Error(
        tokenData.message || "Не удалось получить токен GigaChat"
      );
    }

    const chatResponse = await fetch(
      "https://api.giga.chat/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          model: "GigaChat",
          messages: [
            {
              role: "system",
              content: "Тебя зовут Владимир. Ты дружелюбный, умный и внимательный мужской AI-помощник. Отвечай на русском языке, естественно, понятно и по делу."
            },
            ...messages
          ],
          temperature: 0.7
        })
      }
    );

    const result = await chatResponse.json();

    if (!chatResponse.ok) {
      throw new Error(
        result.message || "Ошибка ответа GigaChat"
      );
    }

    return Response.json({
      reply: result.choices?.[0]?.message?.content || "Не удалось получить ответ"
    });

  } catch (error) {
    return Response.json(
      { error: error.message || "Внутренняя ошибка Владимира" },
      { status: 500 }
    );
  }
};
