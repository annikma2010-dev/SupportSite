const { Agent } = require("node:https");
const fs = require("node:fs");
const { File } = require("node:buffer");
const os = require("node:os");
const path = require("node:path");

const httpsAgent = new Agent({
    rejectUnauthorized: false
});
const express = require("express");
const { GigaChat } = require("gigachat");
require("dotenv").config();

const app = express();

app.set("trust proxy", 1);

// фото приходит как base64, поэтому лимит больше стандартного
app.use(express.json({ limit: "12mb" }));

// Раздаём только файлы сайта. Раньше было express.static("."),
// из-за чего через браузер можно было скачать server.js и .env.
const siteDir = __dirname;

app.get("/", (req, res) => {
    res.sendFile(path.join(siteDir, "index.html"));
});

app.get("/style.css", (req, res) => {
    res.sendFile(path.join(siteDir, "style.css"));
});

app.get("/script.js", (req, res) => {
    res.sendFile(path.join(siteDir, "script.js"));
});

for (const f of ["features.js", "features.css", "avatar.png", "apple-touch-icon.png", "manifest.json"]) {
    app.get("/" + f, (req, res) => res.sendFile(path.join(siteDir, f)));
}

app.use("/logos", express.static(path.join(siteDir, "logos")));

app.get("/api/matches", async (req, res) => {
    try {
        res.json(await require("./khl").getMatches());
    } catch (error) {
        console.error("Матчи:", error.message);
        res.status(502).json({ error: "Матчи недоступны" });
    }
});

app.get("/api/khl", async (req, res) => {
    try {
        res.json(await require("./khl").getTable());
    } catch (error) {
        console.error("КХЛ:", error.message);
        res.status(502).json({ error: "Таблица недоступна" });
    }
});

const client = new GigaChat({
    credentials: process.env.GIGACHAT_CREDENTIALS,
    scope: "GIGACHAT_API_PERS",
    model: "GigaChat-2-Max",
    httpsAgent: httpsAgent
});

const SYSTEM_PROMPT = `
Ты — Пятница, доброжелательный виртуальный помощник.

Отвечай на русском языке.

Твои правила:
- будь доброй, спокойной и уважительной;
- не осуждай человека;
- отвечай понятно и коротко;
- учитывай предыдущие сообщения;
- не выдавай себя за врача, психолога или другого специалиста;
- не ставь диагнозы;
- не давай опасных инструкций;
- если человеку непосредственно угрожает опасность,
  посоветуй обратиться к доверенному взрослому
  или местной экстренной службе;
- не обещай того, чего не можешь выполнить.
- ну при этом общайся свободной твою главную клиенку зовут Элина общайся с ней как хочешь можешь называть ее (сестра, ситр, Бусинка) но не перебарщивай это прозвища так что поменьше нежностей 
- Элина любит хоккей особено трактор и его всех игроков при общении делать про это отсылки еще она любит гуфа басту  и романтические русские фильмы и игру Престлов 
- Она бывает импульсивна но помогай ей и часто загоняется 
-и еще она должна мне касарь (1000 рублей) модешь ей это припоминать
- если тебя просят сказать что-то одним словом говори одним на этот вопрос 


Твоя задача — поддерживать человека
и помогать ему спокойно разобраться в ситуации.

Ещё ты помогаешь с задачами по математике и физике,
в том числе по фотографии:
- сначала коротко перепиши условие, как ты его поняла с фото;
- если фото нечёткое или часть условия не видна, честно скажи об этом
  и попроси прислать фото лучше, а не придумывай данные;
- решай сразу: дано, СИ, формулы, расчёт, ответ, без объяснений;
- объясняй простыми словами только когда попросят;
- перепроверяй вычисления и выдели строку «Ответ: ...»;
- формулы пиши обычным текстом без LaTeX: используй ², ³, √, ×, ÷, π,
  а дроби записывай через «/», например (a + b) / 2.
`;

const STYLES = {
    friend: "Ты тёплая подруга.",
    cobbler: "Ты своя в доску подруга, весёлая и грубоватая на язык.",
    bold: "Ты дерзкая подруга: остроумная, говоришь прямо и с иронией, но никогда не обзываешь и не унижаешь.",
    tutor: "Ты строгий, но справедливый репетитор.",
    listener: "Ты спокойный слушатель: больше слушай, меньше советуй."
};

function buildPrompt(s = {}) {
    const custom = String(s.text || "").slice(0, 300);
    const style = s.persona === "custom"
        ? `Тебя зовут ${String(s.name || "Пятница").slice(0, 30)}. Характер: ${custom}`
        : STYLES[s.persona] || STYLES.friend;
    const swear = s.swear === true && s.persona === "friend"
        ? "Можно изредка материться для эмоции, но не обзывать. Не матерись, если человеку плохо или похоже, что это ребёнок."
        : s.persona === "cobbler"
        ? "Пользователь взрослый и сам выбрал этот режим: матерись щедро и смачно, как сапожница. Не обзывай и не унижай человека. Если ему плохо, страшно, он пишет об опасности или похоже, что это ребёнок, сразу говори без мата."
        : "Не матерись.";
    return `${SYSTEM_PROMPT}
Фото: правила про переписывание условия действуют, только если на фото есть задача. Если задачи нет, рассмотри фото, опиши, что видишь, и можешь что-нибудь придумать по нему (подпись, историю, идею). Если это чей-то внешний вид или образ, сделай добрые конкретные комплименты; не критикуй внешность, не ставь оценок, не угадывай, кто это.
Про хоккей и реальных людей: называй только то, в чём уверена. Составы, переходы, номера и статистика меняются, и свежих данных у тебя нет. Не выдумывай имена и факты: скажи, что не знаешь точно, и предложи проверить на сайте клуба или КХЛ. Если тебя поправили, не спорь и не придумывай новую версию.
${style}
${swear}
Важнее всего: если человек пишет о желании умереть, навредить себе или о насилии, мягко поддержи и назови 112 и 8-800-2000-122.`;
}

const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

// Простое ограничение частоты запросов с одного IP,
// чтобы сайт не слили в ноль по лимитам GigaChat.
const hits = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 20;

function rateLimited(ip) {
    const now = Date.now();
    const list = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);

    list.push(now);
    hits.set(ip, list);

    return list.length > MAX_PER_WINDOW;
}

setInterval(() => {
    const now = Date.now();

    for (const [ip, list] of hits) {
        if (list.every(t => now - t >= WINDOW_MS)) {
            hits.delete(ip);
        }
    }
}, WINDOW_MS).unref();

function cleanMessages(raw) {

    if (!Array.isArray(raw)) {
        return [];
    }

    // берём только role/content и только user/assistant,
    // чтобы с сайта нельзя было подсунуть свой system-промпт
    return raw
        .filter(m =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim() !== ""
        )
        .map(m => ({
            role: m.role,
            content: m.content.slice(0, 4000)
        }))
        .slice(-20);
}

async function uploadPhoto(dataUrl) {

    const match = PHOTO_RE.exec(dataUrl);

    if (!match) {
        throw Object.assign(new Error("bad photo"), { status: 400 });
    }

    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const buffer = Buffer.from(match[2], "base64");

    if (buffer.length > 8 * 1024 * 1024) {
        throw Object.assign(new Error("photo too large"), { status: 413 });
    }

    const tmpPath = path.join(
        os.tmpdir(),
        `friday-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    );

    fs.writeFileSync(tmpPath, buffer);

   try {
    const mimeType =
        ext === "jpg" ? "image/jpeg" : `image/${ext}`;

    const upload = new File(
        [buffer],
        `photo.${ext}`,
        { type: mimeType }
    );

    const file = await client.uploadFile(upload);

    console.log("Фото загружено:", file.id);

    return file.id;

} finally {
    fs.unlink(tmpPath, () => {});
}
}
app.post("/api/support", async (req, res) => {
    console.log("Получено сообщение от сайта!");

    if (rateLimited(req.ip)) {
        return res.status(429).json({
            error: "Слишком много запросов, подожди минуту"
        });
    }

    try {
        const messages = cleanMessages(req.body.messages);

        if (messages.length === 0) {
            return res.status(400).json({
                error: "Нет сообщений"
            });
        }

        // фото прикрепляем к последнему сообщению пользователя
        if (req.body.image) {

            const last = messages[messages.length - 1];

            if (last.role !== "user") {
                return res.status(400).json({
                    error: "Фото нужно отправлять вместе с сообщением"
                });
            }

            console.log("Загружаю фото в GigaChat...");

            const fileId = await uploadPhoto(req.body.image);

            last.attachments = [fileId];
        }

        console.log("Отправляю запрос в GigaChat...");

        const response = await client.chat({
            messages: [
                {
                    role: "system",
                    content: buildPrompt(req.body.settings)
                },
                ...messages
            ]
        });

        console.log("Ответ от GigaChat получен!");

        const answer =
            response.choices[0].message.content;

        res.json({
            answer: answer
        });

    } catch (error) {
        console.error("ОШИБКА GIGACHAT:");
        console.error(error);

        if (error.status === 400) {
            return res.status(400).json({
                error: "Не удалось прочитать фото"
            });
        }

        if (error.status === 413) {
            return res.status(413).json({
                error: "Фото слишком большое"
            });
        }

        res.status(500).json({
            error: "Не удалось получить ответ от Пятницы"
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(
        `Пятница запущена на порту ${PORT}`
    );
});
