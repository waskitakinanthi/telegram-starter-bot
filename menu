// src/commands.js
import { InlineKeyboard } from "grammy";

const PAWUKON_SHEET_ID = "1BRBxUU7tfhCz0G3hSHFtx0WzAY7kTSoCGobgh6iMWvc";
const PAWUKON_WORKSHEET = "pawukon";

// Acuan: 1 Januari 0001 = Kuru Welut (#17), Sabtu (7) | Urutan hari: Ahad=1 .. Sabtu=7
const ANCHOR_UTC_MS = Date.UTC(1, 0, 1);
const ANCHOR_HARI_KE_7 = 7;

const URUTAN_30_WUKU = [
  "sintå", "landĕp", "wukir", "kurantil", "tolu", "gumbṛg",
  "warigålit", "warigåguṅ", "juṅwaṅi", "suṅsaṅ", "duṅulan", "kuniṅan",
  "laṅkir", "maṇḍasiyå", "julupujuṅ", "pahang", "kuruwĕlut", "marakéh",
  "tambir", "mĕḍaṅkuṅan", "maktal", "wuyé", "manahil", "pråṅbakat",
  "bålå", "wugu", "wayaṅ", "kulawu", "ḍukut", "watugunuṅ",
];

const SIKLUS_WUKU_MULA_KURUWĚLUT = [
  ...URUTAN_30_WUKU.slice(16),
  ...URUTAN_30_WUKU.slice(0, 16),
];

const HARI_URUTAN_1_7 = [
  { ke: 1, label: "Ahad", kolom: "ahad" },
  { ke: 2, label: "Senin", kolom: "sĕnèn" },
  { ke: 3, label: "Selasa", kolom: "slåså" },
  { ke: 4, label: "Rabu", kolom: "ṛbo" },
  { ke: 5, label: "Kamis", kolom: "kĕmis" },
  { ke: 6, label: "Jumat", kolom: "jumuwaꞕ" },
  { ke: 7, label: "Sabtu", kolom: "sĕtu" },
];

const KOLOM_HARI_SET = new Set(["ahad", "sĕnèn", "slåså", "ṛbo", "kĕmis", "jumuwaꞕ", "sĕtu"]);

let cachePawukonRows = null;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normKey(teks) {
  let s = String(teks ?? "").toLowerCase();
  const peta = {
    "å": "a", "ā": "a", "ĕ": "e", "é": "e", "è": "e",
    "ᶇ": "ng", "ṅ": "ng", "ṛ": "re", "ꞕ": "h",
    "ḍ": "d", "ṭ": "t", "ś": "s", "ṣ": "s", "ḷ": "le",
  };
  for (const [k, v] of Object.entries(peta)) {
    s = s.split(k).join(v);
  }
  return s.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function hariIniUtcDate() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function parseTanggalDariTeks(teks) {
  if (!teks) return null;
  const mIso = String(teks).match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (mIso) {
    const y = Number(mIso[1]);
    const m = Number(mIso[2]) - 1;
    const d = Number(mIso[3]);
    const dt = new Date(Date.UTC(y, m, d));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === m && dt.getUTCDate() === d) return dt;
  }
  return null;
}

function hitungAcuanWukuHari(utcDate) {
  const selisih = Math.floor((utcDate.getTime() - ANCHOR_UTC_MS) / 86_400_000);
  const mod7 = (((ANCHOR_HARI_KE_7 - 1) + selisih) % 7 + 7) % 7;
  const infoHari = HARI_URUTAN_1_7[mod7];

  const mod210 = ((selisih % 210) + 210) % 210;
  const idxSiklus = Math.floor(mod210 / 7);
  const namaWuku = SIKLUS_WUKU_MULA_KURUWĚLUT[idxSiklus];
  const idx30 = URUTAN_30_WUKU.indexOf(namaWuku);
  const noWuku = idx30 >= 0 ? idx30 + 1 : idxSiklus + 1;
  const noHari210 = mod210 + 1;

  return {
    noWuku,
    namaWuku,
    noHari210,
    hariKe: infoHari.ke,
    namaHari: infoHari.label,
    kolomHari: infoHari.kolom,
  };
}

function tebalkanAwalan(teks) {
  const s = String(teks ?? "").trim();
  if (!s) return "";
  if (s.includes("<b>")) return s;

  const barisHasil = [];
  for (const rawLine of s.split(/\r?\n/)) {
    const b = rawLine.trim();
    if (!b) continue;
    const low = b.toLowerCase();
    if (low === "padéwan lan upacarané" || low === "padewan lan upacarané" || low === "pañåndrå lan pralambaṅé.") {
      barisHasil.push(`<b>${escapeHtml(b)}</b>`);
      continue;
    }
    const m = b.match(/^([^:\n]{1,75}?)\s*:\s*(.*)$/);
    if (m) {
      barisHasil.push(`<b>${escapeHtml(m[1].trim())}</b> : ${escapeHtml(m[2].trim())}`);
    } else {
      barisHasil.push(escapeHtml(b));
    }
  }
  return barisHasil.join("\n");
}

async function ambilSheetRowsViaApi(spreadsheetId, worksheetName) {
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;
  if (!apiKey) return null;
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}` +
    `/values/${encodeURIComponent(worksheetName)}?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url);
  if (!resp.ok) return null;
  const json = await resp.json();
  const values = Array.isArray(json?.values) ? json.values : [];
  if (values.length < 2) return [];
  const headers = values[0].map((h) => normKey(h));
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const rowArr = values[i] || [];
    const obj = {};
    headers.forEach((hk, idx) => {
      if (hk) obj[hk] = String(rowArr[idx] ?? "").trim();
    });
    rows.push(obj);
  }
  return rows;
}

async function muatPawukonRows() {
  if (cachePawukonRows) return cachePawukonRows;
  const rows = await ambilSheetRowsViaApi(PAWUKON_SHEET_ID, PAWUKON_WORKSHEET);
  cachePawukonRows = rows ?? [];
  return cachePawukonRows;
}

async function susunIsiPawukon(utcDate, teksPesan = "") {
  const info = hitungAcuanWukuHari(utcDate);

  let noWuku = info.noWuku;
  let namaWuku = info.namaWuku;
  const matchWuku = String(teksPesan).match(/wuku\s*aktif\s*:\s*(\d{1,2})\b/i);
  if (matchWuku) {
    const n = Number(matchWuku[1]);
    if (n >= 1 && n <= 30) {
      noWuku = n;
      namaWuku = URUTAN_30_WUKU[n - 1];
    }
  }

  const rows = await muatPawukonRows();
  const targetNorm = normKey(namaWuku);
  const cocok =
    rows.find((r) => normKey(r.wuku) === targetNorm) ||
    rows.find((r) => targetNorm && normKey(r.wuku).includes(targetNorm)) ||
    null;

  const judulWuku = `wuku ${noWuku}/${info.noHari210} ${namaWuku} — ${info.namaHari} (hari ke-${info.hariKe})`;
  const bagian = [
    `<code>/setgambar ${noWuku}</code>`,
    "<b>Pawukon</b>",
    `<b>${escapeHtml(judulWuku)}</b>`,
  ];

  if (!cocok) {
    bagian.push(
      "<b>Keterangan</b> : <i>Data set pawukon belum terhubung (atur GOOGLE_SHEETS_API_KEY di environment FadeHost untuk menarik sheet pawukon_aj / pawukon).</i>",
    );
    return bagian.join("\n");
  }

  const isiHari = tebalkanAwalan(cocok[info.kolomHari] ?? "");
  const padewanRaw = Object.entries(cocok).find(
    ([k, v]) => k !== "wuku" && !KOLOM_HARI_SET.has(k) && Boolean(v),
  )?.[1] ?? "";
  const padewan = tebalkanAwalan(padewanRaw);

  if (isiHari) bagian.push(isiHari);
  if (padewan) bagian.push(`\n${padewan}`);

  return bagian.join("\n");
}

function pecahPesan(teks, batas = 3800) {
  if (teks.length <= batas) return [teks];
  const chunks = [];
  let current = "";
  for (const line of teks.split("\n")) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > batas && current) {
      chunks.push(current);
      current = line;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [teks.slice(0, batas)];
}

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply(
      `Hi ${ctx.from?.first_name ?? "there"}. I am alive and hosted on FadeHost. Send /help to see what I can do.`,
      {
        reply_markup: new InlineKeyboard().text("Pawukon", "pawukon").row().text("Ping me", "ping"),
      },
    ),
  );

  bot.command("help", (ctx) =>
    ctx.reply(
      [
        "Commands:",
        "/start  say hello",
        "/help   this list",
        "/ping   check I am awake",
        "/id     show chat and user ids",
        "",
        "Send me any text and I echo it back.",
      ].join("\n"),
    ),
  );

  bot.command("ping", (ctx) => ctx.reply("pong"));

  bot.command("id", (ctx) =>
    ctx.reply(`Chat id: ${ctx.chat.id}\nYour id: ${ctx.from?.id ?? "unknown"}`),
  );

  bot.callbackQuery("ping", (ctx) => ctx.answerCallbackQuery({ text: "pong" }));

  bot.callbackQuery("pawukon", async (ctx) => {
    await ctx.answerCallbackQuery();
    const teksPesan = ctx.callbackQuery?.message?.text ?? "";
    const tglPakai = parseTanggalDariTeks(teksPesan) ?? hariIniUtcDate();
    const isi = await susunIsiPawukon(tglPakai, teksPesan);
    const potongan = pecahPesan(isi, 3800);
    const total = potongan.length;

    for (let i = 0; i < total; i++) {
      const teksKirim = total === 1 ? potongan[i] : `<b>[${i + 1}/${total}]</b>\n${potongan[i]}`;
      await ctx.reply(teksKirim, { parse_mode: "HTML" });
    }
  });

  bot.on("message:text", (ctx) => ctx.reply(ctx.message.text));
}
