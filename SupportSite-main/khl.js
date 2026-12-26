// Таблица КХЛ с 24sport.by, кэш на 3 часа
const URL_TABLE = "https://24sport.by/turnirnaya-tablica-kkhl";

function parseTable(html) {
    const teams = {};
    for (const row of html.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
        const cells = (row.match(/<td[\s\S]*?<\/td>/gi) || [])
            .map(c => c.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim());
        if (cells.length < 9) continue;
        const name = cells[1].replace(/ Мг$/, "");
        const goals = cells[7].split(/\s*(?:[–—-]|&ndash;)\s*/).map(Number);
        const data = [Number(cells[2]), Number(cells[8]), goals[0], goals[1]];
        if (data[0] > 0 && data.every(Number.isFinite)) teams[name] = data;
    }
    return teams;
}

let cache = null;
async function getTable() {
    if (cache && Date.now() - cache.at < 3 * 3600 * 1000) return cache;
    const res = await fetch(URL_TABLE, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error("table " + res.status);
    const teams = parseTable(await res.text());
    if (Object.keys(teams).length < 20) throw new Error("table format changed");
    cache = { at: Date.now(), teams };
    return cache;
}

module.exports = { getTable, parseTable };

// Ближайшие матчи КХЛ из открытой базы TheSportsDB (бесплатный ключ 123)
const NAMES = [
    [/traktor/, "Трактор"], [/metallurg/, "Металлург"], [/avangard/, "Авангард"], [/neftek?h?imik/, "Нефтехимик"],
    [/avtomobilist|automobilist/, "Автомобилист"], [/salavat/, "Салават Юлаев"], [/amur/, "Амур"], [/barys/, "Барыс"],
    [/ak ?bars/, "Ак Барс"], [/admiral/, "Адмирал"], [/sibir/, "Сибирь"], [/cska/, "ЦСКА"], [/lokomotiv/, "Локомотив"],
    [/torpedo/, "Торпедо"], [/minsk/, "Динамо Минск"], [/d[yi]namo mos/, "Динамо Москва"], [/severstal/, "Северсталь"],
    [/spartak/, "Спартак"], [/\bska\b/, "СКА"], [/shanghai|kunlun|dragons/, "Шанхай Дрэгонс"], [/sochi/, "Сочи"], [/lada/, "Лада"]
];
const ru = name => (NAMES.find(([re]) => re.test(String(name).toLowerCase())) || [])[1];

function parseEvents(events, now = Date.now()) {
    return (events || [])
        .map(e => ({ home: ru(e.strHomeTeam), away: ru(e.strAwayTeam),
            start: Date.parse(e.dateEvent + "T" + (e.strTime || "00:00:00").slice(0, 8) + "Z") }))
        .filter(m => m.home && m.away && m.start > now - 3 * 3600 * 1000)
        .sort((a, b) => a.start - b.start);
}

function parseResults(events) {
    return (events || [])
        .filter(e => e.intHomeScore != null && e.intAwayScore != null && e.intHomeScore !== "" && e.intAwayScore !== "")
        .map(e => ({ home: ru(e.strHomeTeam), away: ru(e.strAwayTeam), score: [Number(e.intHomeScore), Number(e.intAwayScore)],
            start: Date.parse(e.dateEvent + "T" + (e.strTime || "00:00:00").slice(0, 8) + "Z") }))
        .filter(m => m.home && m.away)
        .sort((a, b) => b.start - a.start);
}

async function load(kind) {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/123/${kind}.php?id=4920`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(kind + " " + res.status);
    return (await res.json()).events || [];
}

let games = null;
async function getMatches() {
    if (!games || Date.now() - games.at > 10 * 60 * 1000) {
        const [next, past] = await Promise.all([load("eventsnextleague"), load("eventspastleague")]);
        games = { at: Date.now(), next, past };
    }
    const results = parseResults(games.past);
    const played = new Set(results.map(m => m.home + m.away + m.start));
    return [...parseEvents(games.next).filter(m => !played.has(m.home + m.away + m.start)), ...results];
}

module.exports.getMatches = getMatches;
module.exports.parseEvents = parseEvents;
module.exports.parseResults = parseResults;
