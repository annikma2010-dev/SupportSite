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
    f.onchange = () => { saved[id] = f[key]; save("settings", saved); apply(); };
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

/* Каникулы */
const dayStart = v => new Date(v + "T00:00:00");
const DEFAULTS = [
    ["Осенние", "2026-10-26", "2026-11-03"],
    ["Зимние", "2026-12-31", "2027-01-10"],
    ["Весенние", "2027-03-27", "2027-04-04"],
    ["Летние", "2027-05-27", "2027-08-31"]
];
let holidays = load("holidays", DEFAULTS);
function holiday() {
    const today = new Date().setHours(0, 0, 0, 0);
    const next = holidays.filter(h => h[1] && h[2] && dayStart(h[2]) >= today)
        .sort((x, y) => x[1].localeCompare(y[1]))[0];
    if (!next) {
        el("hName").textContent = "Каникулы";
        el("days").textContent = "📅";
        el("daysText").textContent = "Впиши новые даты ниже";
        return;
    }
    const left = Math.round((dayStart(next[1]) - today) / 86400000);
    el("hName").textContent = next[0] + " каникулы";
    el("days").textContent = left > 0 ? left : "🎉";
    el("daysText").textContent = left > 0 ? "дней осталось" : "Уже идут, отдыхай!";
}
el("hList").replaceChildren(...holidays.map((h, i) => {
    const row = document.createElement("div");
    row.className = "hrow";
    row.append(h[0]);
    for (const k of [1, 2]) {
        const input = document.createElement("input");
        input.type = "date";
        input.value = h[k];
        input.setAttribute("aria-label", h[0] + (k === 1 ? ": начало" : ": конец"));
        input.onchange = () => { holidays[i][k] = input.value; save("holidays", holidays); holiday(); };
        row.append(input);
    }
    return row;
}));
holiday();
setInterval(holiday, 60000);

/* Шар */
const answers = ["Да!", "Скорее да", "Звёзды за", "Спроси позже", "Пока туманно", "Вряд ли", "Нет", "Всё в твоих руках"];
function shake() {
    el("fortune").textContent = "…";
    el("orb").classList.add("shake");
    setTimeout(() => {
        el("orb").classList.remove("shake");
        el("fortune").textContent = answers[Math.floor(Math.random() * answers.length)];
    }, 900);
}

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
