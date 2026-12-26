const app = document.querySelector(".app");
app.dataset.tab = "chat";
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const el = id => document.getElementById(id);

document.querySelectorAll("button[data-tab]").forEach(b => b.onclick = () => {
    app.dataset.tab = b.dataset.tab;
    app.classList.remove("menu-open");
    document.querySelectorAll("button[data-tab]").forEach(x => x.classList.toggle("active", x === b));
});

const fields = ["persona", "cName", "cText", "icon", "swear", "theme"];
const saved = load("settings", {});
function apply() {
    document.body.dataset.theme = el("theme").value;
    const icon = el("icon").value;
    if (icon) el("avatar").textContent = icon;
    else el("avatar").innerHTML = '<img src="avatar.png" alt="">';
}
fields.forEach(id => {
    const f = el(id), key = f.type === "checkbox" ? "checked" : "value";
    if (id in saved) f[key] = saved[id];
    f.onchange = () => { if (id === "persona" && f.value === "cobbler" && !confirm("В этом режиме много мата. Тебе есть 18?")) f.value = "friend"; saved[id] = f[key]; save("settings", saved); apply(); };
});
apply();
function getSettings() {
    return { persona: el("persona").value, name: el("cName").value, text: el("cText").value, swear: el("swear").checked };
}

function quick(text) { userText.value = text; sendMessage(); }

function addActions(message, text) {
    const row = document.createElement("div");
    row.className = "actions";
    const add = (label, fn) => {
        const b = document.createElement("button");
        b.textContent = label; b.onclick = fn; row.append(b);
    };
    add("Объясни попроще", () => quick("Объясни попроще"));
    add("⭐ В избранное", () => { const f = load("favs", []); f.push(text); save("favs", f); render(); });
    message.append(row);
}

function mood(m) {
    const list = load("moods", []);
    list.push(new Date().toLocaleDateString("ru-RU", { weekday: "short" }) + " " + m);
    save("moods", list.slice(-7)); render();
}

function addRem() {
    const text = el("remText").value.trim(), time = el("remTime").value;
    if (!text || !time) return;
    save("rems", [...load("rems", []), { text, time }]);
    el("remText").value = ""; render();
}
setInterval(() => {
    const d = new Date(), now = d.toTimeString().slice(0, 5), day = d.toDateString();
    const list = load("rems", []);
    for (const r of list) {
        if (r.time === now && r.done !== day) { r.done = day; save("rems", list); alert("Напоминаю: " + r.text); }
    }
}, 15000);

function listInto(id, key, label) {
    el(id).replaceChildren(...load(key, []).map((item, i) => {
        const b = document.createElement("button");
        b.textContent = label(item) + "  ✕";
        b.title = "Удалить";
        b.onclick = () => { const l = load(key, []); l.splice(i, 1); save(key, l); render(); };
        return b;
    }));
}
function render() {
    el("moods").textContent = load("moods", []).join(" · ");
    listInto("rems", "rems", r => r.time + " " + r.text);
    listInto("favs", "favs", t => t.slice(0, 120));
}
render();

let tick = null;
function timer() {
    if (tick) { clearInterval(tick); tick = null; el("clock").textContent = "25:00"; el("timerBtn").textContent = "Старт"; return; }
    const end = Date.now() + 25 * 60 * 1000;
    el("timerBtn").textContent = "Стоп";
    tick = setInterval(() => {
        const s = Math.max(0, Math.round((end - Date.now()) / 1000));
        el("clock").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
        if (!s) { timer(); alert("Отдохни 5 минут"); }
    }, 500);
}

if (new Date().getDay() === 5) {
    document.querySelector(".chat .bubble").textContent = "Ура, пятница! 🎉 Неделя позади. Как ты?";
}

/* История чатов: хранится в этом браузере, без фото */
const greeting = chat.innerHTML;
let chatId = String(Date.now());

new MutationObserver(() => {
    if (!conversation.length) return;
    const all = load("chats", []);
    const item = { id: chatId, title: conversation[0].content.slice(0, 40), messages: conversation };
    const i = all.findIndex(c => c.id === chatId);
    if (i < 0) all.unshift(item); else all[i] = item;
    save("chats", all.slice(0, 50));
    listChats();
}).observe(chat, { childList: true });

function showChat(id, messages) {
    if (busy) return;
    clearChat();
    chatId = id;
    chat.innerHTML = greeting;
    for (const m of messages) addMessage(m.content, m.role === "user" ? "user" : "friday");
    conversation = [...messages];
    lastAnswer = messages.filter(m => m.role === "assistant").pop()?.content || "";
    document.querySelector('nav [data-tab="chat"]').click();
}

function newChat() { showChat(String(Date.now()), []); }

function listChats() {
    el("chatList").replaceChildren(...load("chats", []).map(c => {
        const row = document.createElement("div");
        const open = document.createElement("button");
        const del = document.createElement("button");
        open.textContent = c.title;
        open.onclick = () => showChat(c.id, c.messages);
        del.textContent = "🗑️";
        del.setAttribute("aria-label", "Удалить чат");
        del.onclick = () => {
            if (busy || !confirm("Удалить этот чат?")) return;
            save("chats", load("chats", []).filter(x => x.id !== c.id));
            if (c.id === chatId) { clearChat(); chat.innerHTML = greeting; chatId = String(Date.now()); }
            listChats();
        };
        row.append(open, del);
        return row;
    }));
}
listChats();

const dayStart = v => new Date(v + "T00:00:00");

/* Прогнозы КХЛ: игры, очки, забито, пропущено */
let TEAMS = {
    "Трактор": [38, 46, 106, 94],
    "Металлург": [38, 50, 133, 107],
    "Авангард": [36, 47, 89, 86],
    "Нефтехимик": [39, 47, 106, 109],
    "Автомобилист": [37, 44, 103, 85],
    "Салават Юлаев": [38, 42, 110, 117],
    "Амур": [37, 42, 77, 69],
    "Барыс": [38, 37, 113, 112],
    "Ак Барс": [38, 39, 89, 92],
    "Адмирал": [38, 32, 91, 116],
    "Сибирь": [38, 34, 86, 103],
    "ЦСКА": [38, 57, 115, 70],
    "Локомотив": [37, 53, 102, 64],
    "Торпедо": [37, 49, 99, 79],
    "Динамо Москва": [39, 49, 91, 86],
    "Северсталь": [39, 48, 101, 92],
    "Спартак": [39, 45, 99, 88],
    "Динамо Минск": [38, 45, 100, 94],
    "СКА": [37, 37, 116, 118],
    "Шанхай Дрэгонс": [36, 36, 94, 106],
    "Сочи": [39, 24, 67, 134],
    "Лада": [38, 19, 59, 125]
};
const AVATARS = { "Трактор": ["ТР", "#111"], "Металлург": ["МТ", "#1d4f91"], "Авангард": ["АВ", "#b5121b"], "Нефтехимик": ["НХ", "#0b6e8a"], "Автомобилист": ["АМ", "#a4161a"], "Салават Юлаев": ["СЮ", "#14743c"], "Амур": ["АМР", "#1b4d9b"], "Барыс": ["БР", "#0a8fb5"], "Ак Барс": ["АБ", "#0f6b3a"], "Адмирал": ["АД", "#122b5c"], "Сибирь": ["СБ", "#1f5fbf"], "ЦСКА": ["ЦСКА", "#c8102e"], "Локомотив": ["ЛОК", "#b00020"], "Торпедо": ["ТП", "#1746a2"], "Динамо Москва": ["ДМ", "#1667b7"], "Северсталь": ["СС", "#3a3f47"], "Спартак": ["СП", "#c4161c"], "Динамо Минск": ["ДМН", "#0d47a1"], "СКА": ["СКА", "#123e8a"], "Шанхай Дрэгонс": ["ШД", "#b71c1c"], "Сочи": ["СЧ", "#00796b"], "Лада": ["ЛД", "#0d5bab"] };
const CITY = { "Трактор": "Челябинск", "Металлург": "Магнитогорск", "Авангард": "Омск", "Нефтехимик": "Нижнекамск", "Автомобилист": "Екатеринбург", "Салават Юлаев": "Уфа", "Амур": "Хабаровск", "Барыс": "Астана", "Ак Барс": "Казань", "Адмирал": "Владивосток", "Сибирь": "Новосибирск", "ЦСКА": "Москва", "Локомотив": "Ярославль", "Торпедо": "Нижний Новгород", "Динамо Москва": "Москва", "Северсталь": "Череповец", "Спартак": "Москва", "Динамо Минск": "Минск", "СКА": "Санкт-Петербург", "Шанхай Дрэгонс": "Санкт-Петербург", "Сочи": "Сочи", "Лада": "Тольятти" };
let matches = [];

function calc(A, B) {
    const x = TEAMS[A], y = TEAMS[B];
    const sa = (x[1] / x[0]) ** 2 * 1.15, sb = (y[1] / y[0]) ** 2;
    const pa = Math.round(100 * sa / (sa + sb));
    let ga = Math.round((x[2] / x[0] + y[3] / y[0]) / 2), gb = Math.round((y[2] / y[0] + x[3] / x[0]) / 2);
    let note = "";
    if (ga === gb) { pa >= 50 ? ga++ : gb++; note = " ОТ"; }
    else if ((ga > gb) !== (pa >= 50)) [ga, gb] = [gb, ga];
    return { pa, ga, gb, note };
}
function node(tag, cls, text = "") {
    const n = document.createElement(tag);
    n.className = cls; n.textContent = text;
    return n;
}
function card({ home, away, start }) {
    const found = arguments[0].score, r = found ? { ga: found[0], gb: found[1], note: "", pa: calc(home, away).pa } : calc(home, away), box = node("div", "card"), top = node("div", "top"), when = node("div", "");
    when.append(node("b", "", start ? new Date(start).toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) : "Свой матч"), node("small", "", CITY[home] || ""));
    const ask = node("button", "go", "↗");
    ask.type = "button";
    ask.setAttribute("aria-label", "Обсудить с Пятницей");
    ask.onclick = () => {
        document.querySelector('nav [data-tab="chat"]').click();
        quick("Обсуди " + (found ? "итог матча" : "прогноз по таблице") + ", не выдумывая фактов об игроках: " + home + " — " + away + ", " + r.ga + ":" + r.gb);
    };
    top.append(when, ask);
    const winner = r.ga > r.gb ? home : away, color = (AVATARS[winner] || ["", "#444"])[1];
    const cell = (name, inner, won) => {
        const c = node("div", "cell"), frame = node("div", "frame");
        frame.style.borderColor = won ? "var(--a)" : "#47435f";
        frame.append(inner);
        c.append(frame, node("span", "", name));
        return c;
    };
    const badge = name => {
        const [letters, bg] = AVATARS[name] || ["🏒", "#444"];
        const b = node("span", "logo", letters);
        b.style.background = bg;
        const img = new Image();
        img.alt = name;
        img.onload = () => { b.replaceChildren(img); b.style.background = "#fff"; };
        img.src = "logos/" + encodeURIComponent(name) + ".png";
        return b;
    };
    const row = node("div", "row3");
    row.append(cell(home, badge(home), winner === home),
        cell(found ? "итог матча" : "прогноз" + r.note, node("b", "score", r.ga + " — " + r.gb), true),
        cell(away, badge(away), winner === away));
    box.append(top, row, node("div", "chance", found ? "Матч сыгран" : "Шансы: " + r.pa + "% и " + (100 - r.pa) + "%"));
    return box;
}
function predict() {
    if (matches.length) el("games").replaceChildren(...matches.map(card));
    else el("games").replaceChildren(node("p", "", "Матчей в базе сейчас нет, загляни на khl.ru."));
}
async function refreshTable() {
    let when = "Цифры запасные, на 25 декабря 2026.";
    try {
        const res = await fetch("/api/khl");
        if (!res.ok) throw new Error();
        const data = await res.json();
        Object.assign(TEAMS, data.teams);
        when = "Таблица получена " + new Date(data.at).toLocaleString("ru-RU") + ".";
    } catch {}
    el("khlSource").textContent = when + " Источник: 24sport.by. «Итог матча» взят из TheSportsDB, «прогноз» посчитан по таблице. Не для ставок.";
    predict();
}
async function refreshMatches() {
    try {
        const res = await fetch("/api/matches");
        if (res.ok) matches = await res.json();
    } catch {}
    predict();
}
predict();
refreshTable();
refreshMatches();
setInterval(refreshTable, 3 * 3600 * 1000);
setInterval(refreshMatches, 15 * 60 * 1000);

/* Письма */
function addLetter() {
    const text = el("letterText").value.trim(), date = el("letterDate").value;
    if (!text || !date || dayStart(date) <= new Date()) return alert("Напиши письмо и выбери дату в будущем.");
    save("letters", [...load("letters", []), { text, date }]);
    el("letterText").value = "";
    listLetters();
}
function listLetters() {
    el("letters").replaceChildren(...load("letters", []).map(l => {
        const p = document.createElement("p");
        const day = dayStart(l.date).toLocaleDateString("ru-RU");
        p.textContent = dayStart(l.date) <= new Date() ? "📬 " + day + ": " + l.text : "🔒 Откроется " + day;
        return p;
    }));
}
listLetters();
setInterval(listLetters, 60000);

function toggleMenu() { app.classList.toggle("menu-open"); }

/* Хоккейный тест: вопросы из проверенного списка. Первый вариант верный */
const HOCKEY = [
    ["Из какого города клуб «Трактор»?", "Челябинск", "Магнитогорск", "Екатеринбург"],
    ["Сколько периодов в хоккейном матче?", "3", "2", "4"],
    ["Сколько минут длится один период?", "20", "15", "30"],
    ["Сколько игроков команды на льду в равных составах, с вратарём?", "6", "5", "7"],
    ["Как называется главный трофей КХЛ?", "Кубок Гагарина", "Кубок Стэнли", "Кубок Харламова"],
    ["Какой номер носил Уэйн Гретцки?", "99", "66", "8"],
    ["Под каким номером играет Александр Овечкин в «Вашингтоне»?", "8", "87", "71"],
    ["Кто из этих хоккеистов родился в Челябинске?", "Сергей Макаров", "Александр Овечкин", "Павел Дацюк"],
    ["На какой позиции играл Владислав Третьяк?", "Вратарь", "Защитник", "Нападающий"],
    ["Из чего делают шайбу?", "Из вулканизированной резины", "Из дерева", "Из металла"],
    ["Из какого города «Металлург»?", "Магнитогорск", "Челябинск", "Череповец"],
    ["Из какого города «Авангард»?", "Омск", "Томск", "Пермь"],
    ["Из какого города «Ак Барс»?", "Казань", "Уфа", "Самара"],
    ["Из какого города «Салават Юлаев»?", "Уфа", "Казань", "Ижевск"],
    ["Из какого города «Локомотив»?", "Ярославль", "Москва", "Тула"],
    ["Из какого города «Автомобилист»?", "Екатеринбург", "Тюмень", "Тольятти"],
    ["Из какого города «Амур»?", "Хабаровск", "Владивосток", "Иркутск"],
    ["Из какого города «Сибирь»?", "Новосибирск", "Красноярск", "Барнаул"],
    ["Из какого города «Северсталь»?", "Череповец", "Вологда", "Липецк"],
    ["Из какого города «Торпедо»?", "Нижний Новгород", "Киров", "Рязань"],
    ["Как называется главный трофей НХЛ?", "Кубок Стэнли", "Кубок Гагарина", "Кубок Мира"],
    ["Что такое хет-трик?", "Три гола одного игрока за матч", "Три удаления подряд", "Три победы подряд"],
    ["Сколько минут длится малый штраф?", "2", "5", "10"],
    ["Сколько минут длится большой штраф?", "5", "2", "20"],
    ["Как называется штрафной бросок один на один с вратарём?", "Буллит", "Пенальти", "Офсайд"],
    ["Как называется положение «вне игры»?", "Офсайд", "Аут", "Фол"],
    ["В каком году начала играть КХЛ?", "2008", "1998", "2015"],
    ["Кто первым выиграл Кубок Гагарина?", "Ак Барс", "Трактор", "СКА"],
    ["Кому «Трактор» проиграл финал Кубка Гагарина в 2025 году?", "Локомотиву", "Металлургу", "Авангарду"],
    ["Кто побил рекорд Гретцки по голам в регулярных чемпионатах НХЛ?", "Александр Овечкин", "Сидни Кросби", "Евгений Малкин"],
    ["За какой клуб НХЛ много лет играет Сидни Кросби?", "Питтсбург Пингвинз", "Бостон Брюинз", "Чикаго Блэкхокс"],
    ["Какой номер у Сидни Кросби?", "87", "78", "97"],
    ["Какой номер носил Марио Лемьё?", "66", "99", "11"],
    ["Под каким номером играл Валерий Харламов?", "17", "20", "9"],
    ["Кто из них тоже родился в Челябинске?", "Евгений Кузнецов", "Илья Ковальчук", "Никита Кучеров"],
    ["Где родился Евгений Малкин?", "Магнитогорск", "Челябинск", "Омск"],
    ["Кто победил СССР в матче «Чудо на льду» 1980 года?", "США", "Канада", "Швеция"],
    ["Чьё имя носит ледовая арена «Трактор» в Челябинске?", "Валерия Белоусова", "Анатолия Тарасова", "Сергея Макарова"],
    ["Какая ширина у хоккейных ворот?", "1,83 м", "2,44 м", "1,5 м"],
    ["Какая высота у хоккейных ворот?", "1,22 м", "1,83 м", "1 м"]
];
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
let round = [], step = 0, score = 0;
function quizButton(label, fn) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.onclick = fn;
    return b;
}
function startQuiz() { round = shuffle(HOCKEY).slice(0, 10); step = 0; score = 0; ask(); }
function ask(note = "") {
    const p = document.createElement("p");
    if (step === round.length) {
        p.textContent = note + " Итог: " + score + " из " + round.length;
        el("quiz").replaceChildren(p, quizButton("Ещё раз", startQuiz));
        return;
    }
    const [question, right, ...wrong] = round[step];
    p.textContent = note + " " + (step + 1) + ". " + question;
    el("quiz").replaceChildren(p, ...shuffle([right, ...wrong]).map(a => quizButton(a, () => {
        const ok = a === right;
        if (ok) score++;
        step++;
        ask(ok ? "✅ Верно!" : "❌ Правильно: " + right + ".");
    })));
}
el("quiz").replaceChildren(quizButton("Начать тест", startQuiz));

/* Игры */
const pick = list => list[Math.floor(Math.random() * list.length)];
const TASKS = ["Напиши другу что-то доброе", "Сделай 10 приседаний", "Выпей стакан воды", "Убери пять вещей на места", "Включи любимую песню и потанцуй", "Обними кого-нибудь из своих", "Нарисуй смешного котика", "Отложи телефон на 15 минут", "Скажи себе комплимент", "Реши одну задачку", "Открой окно и подыши", "Вспомни три хороших события дня"];
const LUCK = ["Повезёт! Но пару тем всё же повтори", "Попадётся то, что знаешь", "Удача рядом: выспись перед экзаменом", "Всё получится, читай задание дважды", "Повтори самую нелюбимую тему, и ты в дамках", "Отличный расклад: не волнуйся и дыши"];
const COOKIES = ["Сегодня повезёт там, где не ждёшь", "Кто-то скоро тебя порадует", "Твоя шутка сегодня зайдёт", "Задача решится проще, чем кажется", "Впереди тёплый разговор", "Ты справляешься лучше, чем думаешь", "Скоро будет повод улыбнуться", "Вкусняшка уже рядом", "Хорошая новость на подходе", "Маленький шаг даст большой результат", "Сегодня твой день, не трать его зря", "Приятный сюрприз уже в пути", "Тебе напишет тот, о ком ты думаешь", "Всё сложится лучше, чем в плане", "Улыбнись: это заразно и вернётся", "Скоро найдётся то, что давно ищешь", "Твоя смелость окупится", "Кто-то тобой тихо гордится", "Отдых сегодня тоже дело", "Новая идея придёт в душе", "Добрый поступок вернётся вдвойне", "Удача любит твою настойчивость", "Впереди отличные выходные", "Ты услышишь нужную песню вовремя", "Не спорь с котом, он прав", "Скоро случится повод для торта", "Твой вопрос решится сам", "Сегодня поверь себе", "Старый друг вспомнит о тебе", "Мечта стала на шаг ближе", "Тебя ждёт тёплое слово", "Ошибка окажется полезной", "Всё, что нужно, уже при тебе", "Утро будет добрее, чем кажется", "Хорошие люди рядом", "Твоё терпение скоро наградят", "Пора сказать спасибо близкому", "Везение прячется в мелочах", "Ты кому-то очень нужен", "Скоро поймёшь то, что не давалось", "Любимая команда тебя порадует", "Сюрприз в кармане старой куртки не исключён", "Сегодня хорошо начинать новое", "Твой смех кому-то поднимет настроение", "Выдохни: ты многое успеваешь", "Нужный ответ придёт неожиданно", "Ждут приятные новости из дома", "Дорога приведёт к хорошему", "Твой талант заметят", "Маленькая радость найдёт тебя к вечеру", "Обнимашки сегодня особенно полезны", "Всё тревожное окажется меньше, чем казалось", "Скоро будет чем похвастаться", "Ты выбираешь правильно", "Погода в душе прояснится", "Вкусный ужин поднимет боевой дух", "Кто-то ждёт твоего сообщения", "Звёзды советуют выспаться", "Сделанное сегодня порадует завтра", "Твоя доброта не пропадёт зря", "Впереди знакомство с интересным человеком", "Шанс постучится дважды", "Сложное станет привычным", "Тебя ждёт маленькая победа", "Хорошее настроение уже загружается", "Скоро прозвучит приятный комплимент", "Не торопись: твоё не убежит", "День закончится лучше, чем начался", "Ты сильнее своей лени", "Любимое дело принесёт радость", "Семейный вечер запомнится", "Сегодня можно побаловать себя", "Твоя идея понравится другим", "Всё получится со второй попытки, а то и с первой", "Тепло вернётся туда, где его ждут", "Приключение ближе, чем диван", "Носки найдут свою пару", "Зарядка телефона и удачи будет полной", "Ты станешь причиной чьей-то улыбки", "Скоро весна в настроении", "Пятница на твоей стороне"];
function game(id) {
    document.querySelectorAll(".game").forEach(g => g.hidden = g.id !== "g-" + id);
    document.querySelectorAll("[data-game]").forEach(b => b.classList.toggle("on", b.dataset.game === id));
}
game("coin");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const anim = (id, frames, ms, extra = {}) =>
    el(id).animate(frames, { duration: still ? 1 : ms, fill: "forwards", easing: "cubic-bezier(.3,.7,.3,1)", ...extra });
let turn = 0, playing = false;
function play(id) {
    if (playing) return;
    playing = true;
    el("out-" + id).textContent = "…";
    let text, last;
    if (id === "coin") {
        const yes = Math.random() < 0.5, to = turn - (turn % 360) + 1800 + (yes ? 0 : 180);
        last = anim("coinBody", [
            { transform: `translateY(0) rotateX(${turn}deg)` },
            { transform: `translateY(-170px) scale(1.25) rotateX(${(turn + to) / 2}deg)`, offset: 0.45 },
            { transform: `translateY(0) rotateX(${to}deg)`, offset: 0.85 },
            { transform: `translateY(-18px) rotateX(${to}deg)`, offset: 0.93 },
            { transform: `translateY(0) rotateX(${to}deg)` }
        ], 1800, { easing: "ease-in-out" });
        turn = to;
        text = yes ? "Да!" : "Нет!";
    } else if (id === "hat") {
        text = pick(TASKS);
        el("note").getAnimations().forEach(a => a.cancel());
        anim("hatBody", [0, -18, 16, -14, 12, -6, 0].map(d => ({ transform: `rotate(${d}deg)` })), 900);
        last = anim("note", [
            { transform: "translateY(60px) scale(.2) rotate(0)", opacity: 0 },
            { transform: "translateY(-120px) scale(1.3) rotate(360deg)", opacity: 1, offset: 0.7 },
            { transform: "translateY(-90px) scale(1) rotate(360deg)", opacity: 1 }
        ], 900, { delay: still ? 0 : 800 });
    } else if (id === "ticket") {
        text = pick(LUCK);
        el("num").textContent = 1 + Math.floor(Math.random() * 25);
        last = anim("ticketBody", [
            { transform: "translateY(-110%) rotateY(0)", clipPath: "inset(100% 0 0 0)" },
            { transform: "translateY(0) rotateY(0)", clipPath: "inset(0 0 0 0)", offset: 0.55 },
            { transform: "translateY(20px) rotateY(360deg) scale(1.15)", clipPath: "inset(0 0 0 0)", offset: 0.85 },
            { transform: "translateY(10px) rotateY(360deg) scale(1)", clipPath: "inset(0 0 0 0)" }
        ], 1800);
    } else {
        const today = new Date().toDateString(), saved = load("cookie", {});
        text = saved.day === today ? saved.text : pick(COOKIES);
        save("cookie", { day: today, text });
        ["left", "right", "crumbs"].forEach(i => el(i).getAnimations().forEach(a => a.cancel()));
        const shakes = [0, -10, 10, -12, 12, 0].map(d => ({ transform: `rotate(${d}deg)` }));
        anim("left", shakes, 600);
        anim("right", shakes, 600).onfinish = () => {
            anim("left", [{ transform: "none" }, { transform: "translate(-60px,35px) rotate(-35deg)" }], 600);
            anim("right", [{ transform: "none" }, { transform: "translate(60px,35px) rotate(35deg)" }], 600);
        };
        el("crumbs").replaceChildren(...Array.from({ length: 18 }, () => document.createElement("i")));
        el("crumbs").querySelectorAll("i").forEach(c => c.animate([
            { transform: "translate(0,0)", opacity: 1 },
            { transform: `translate(${Math.random() * 260 - 130}px, ${Math.random() * 180 - 50}px)`, opacity: 0 }
        ], { duration: still ? 1 : 900, delay: still ? 0 : 600, fill: "both" }));
        last = anim("out-cookie", [
            { transform: "scaleX(0)", opacity: 0 }, { transform: "scaleX(1)", opacity: 1 }
        ], 700, { delay: still ? 0 : 1000 });
    }
    last.onfinish = () => {
        el("out-" + id).textContent = id === "cookie" ? text + ". Новая печенька завтра!" : text;
        playing = false;
    };
}

