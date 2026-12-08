const fs = require("fs");
const path = require("path");
const TelegramBot = require("node-telegram-bot-api");

// Ambil token dari Environment Variable panel (atau isi cadangan sementara)
const BOT_TOKEN =
  process.env.TELEGRAM_BOT_TOKEN ||
  "9080926847:AAFXbdFN_JcluPpuTBEERVRvGYxqP1yVsOc";

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

const PEPENGET_DB_PATH = path.join(__dirname, "pepenget_users.json");
const CHAT_STATE = {};
const KLIK_SUDAH_DIPROSES = new Set();

// ------------------------------------------------------------------------------
// 1. TEKS & LABEL MENU
// ------------------------------------------------------------------------------
const LABEL_TITI_MANGSA = "Ŧiti Måṅså";
const LABEL_TEMOKAKE = "Tĕmokaké Ŧiti Måṅså";
const LABEL_MUMULE = "Mumulé Kaᶇ Sumaré";
const LABEL_PITULUNGAN = "Pituluṅan";

const PROMPT_TEMOKAKE =
  "tulis ŧiŧi måṅså kaᶇ dikaᶉṣakaké kaṇṭi bĕnĕᶉ miturut panaṅgalan kaᶇ pṛlu kasumurubi..\n" +
  "upamané :\n" +
  "jåwå 1.1.1900\n" +
  "masèhi 1/1/2000\n" +
  "hijriyaꞕ 1-1-1450";

const PROMPT_MUMULE =
  "tulis ŧiŧi måṅså tilaᶉ doñå kaṇṭi bĕnĕᶉ miturut panaṅgalan kaᶇ pṛlu kasumurubi..\n" +
  "upamané :\n" +
  "jåwå 1.1.1900\n" +
  "masèhi 1/1/2000\n" +
  "hijriyaꞕ 1-1-1450";

const TEKS_PITULUNGAN =
  "ALMANAK JAWA\n" +
  "Ṅĕmot pananggalan jåwå kaṇṭi jaṅkĕp, ugå nĕmot panaṅgalan hijriyah astronomis lan aritmatis, " +
  "panaṅgalan çåkå jåwå lan pèᶉṣiyaꞕ. Pawukon lan praboté ugå jaṅkĕp kamot in panaṅgalan iki, " +
  "ora kèri tumbuk wuku lan liyå liyané. yèn ṇaᶉṣakaké sabèn kålå måṅså kan wus tinamtokaké " +
  'bakal nåmpå péléṅĕt panaṅgalan jåwå biså dipilih "sĕdyå", sawatårå yèn ora kapurih supåyå ' +
  'nĕtĕpaké in pilihan "suwuᶇ".';

function bersihkanTeks(teks) {
  if (!teks) return "";
  return teks
    .replace(/\b(pantangan|sangkar)\b/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ------------------------------------------------------------------------------
// 2. PENYIMPANAN STATUS PEPENGET (sĕdyå / suwuᶇ)
// ------------------------------------------------------------------------------
function muatPepenget() {
  try {
    if (fs.existsSync(PEPENGET_DB_PATH)) {
      const raw = fs.readFileSync(PEPENGET_DB_PATH, "utf-8");
      return new Set(JSON.parse(raw).map(Number));
    }
  } catch (err) {
    console.error("Gagal membaca pepenget_users.json:", err.message);
  }
  return new Set();
}

function simpanPepenget(usersSet) {
  const arr = Array.from(usersSet).sort((a, b) => a - b);
  fs.writeFileSync(PEPENGET_DB_PATH, JSON.stringify(arr, null, 2), "utf-8");
}

function togglePepenget(chatId) {
  const users = muatPepenget();
  if (users.has(chatId)) {
    users.delete(chatId);
    simpanPepenget(users);
    return false;
  }
  users.add(chatId);
  simpanPepenget(users);
  return true;
}

function statusPepenget(chatId) {
  return muatPepenget().has(chatId);
}

// ------------------------------------------------------------------------------
// 3. KEYBOARD MENU UTAMA TETAP (2x2) & SUB-MENU INLINE
// ------------------------------------------------------------------------------
function kbMenuUtama() {
  return {
    reply_markup: {
      keyboard: [
        [{ text: LABEL_TITI_MANGSA }, { text: LABEL_TEMOKAKE }],
        [{ text: LABEL_MUMULE }, { text: LABEL_PITULUNGAN }],
      ],
      resize_keyboard: true,
      is_persistent: true,
    },
  };
}

function kbSubKalender() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Pawukon", callback_data: "sub_pawukon" },
          { text: "Tumbuk Wuku", callback_data: "sub_tumbuk_wuku" },
        ],
      ],
    },
  };
}

function kbSubPitulungan(chatId) {
  const label = statusPepenget(chatId) ? "Pepenget: sĕdyå" : "Pepenget: suwuᶇ";
  return {
    reply_markup: {
      inline_keyboard: [[{ text: label, callback_data: "toggle_pepenget" }]],
    },
  };
}

// ------------------------------------------------------------------------------
// 4. HANDLER PERINTAH, TOMBOL MENU & CALLBACK
// ------------------------------------------------------------------------------
bot.onText(/^\/(start|menu)(?:@\w+)?$/i, (msg) => {
  const chatId = msg.chat.id;
  CHAT_STATE[chatId] = {};
  bot.sendMessage(chatId, "<b>mĕnu utama</b>", {
    parse_mode: "HTML",
    ...kbMenuUtama(),
  });
});

bot.on("message", (msg) => {
  if (!msg.text || msg.text.startsWith("/")) return;

  const chatId = msg.chat.id;
  const teks = msg.text.trim();

  if (teks === LABEL_TITI_MANGSA) {
    CHAT_STATE[chatId] = { tanggal_aktif: teks };
    bot.sendMessage(
      chatId,
      bersihkanTeks(
        `<b>${LABEL_TITI_MANGSA}</b>\n<i>(Mode uji tampilan menu Node.js — data sheet belum dimuat)</i>`
      ),
      { parse_mode: "HTML", ...kbSubKalender() }
    );
    return;
  }

  if (teks === LABEL_TEMOKAKE) {
    CHAT_STATE[chatId] = { mode: "temokake" };
    bot.sendMessage(chatId, bersihkanTeks(PROMPT_TEMOKAKE), {
      parse_mode: "HTML",
      ...kbMenuUtama(),
    });
    return;
  }

  if (teks === LABEL_MUMULE) {
    CHAT_STATE[chatId] = { mode: "mumule" };
    bot.sendMessage(chatId, bersihkanTeks(PROMPT_MUMULE), {
      parse_mode: "HTML",
      ...kbMenuUtama(),
    });
    return;
  }

  if (teks === LABEL_PITULUNGAN) {
    CHAT_STATE[chatId] = {};
    bot.sendMessage(chatId, bersihkanTeks(TEKS_PITULUNGAN), {
      parse_mode: "HTML",
      ...kbSubPitulungan(chatId),
    });
    return;
  }

  const mode = (CHAT_STATE[chatId] || {}).mode;

  if (mode === "temokake") {
    CHAT_STATE[chatId] = { mode: null, tanggal_aktif: teks };
    bot.sendMessage(
      chatId,
      bersihkanTeks(
        `<b>${LABEL_TEMOKAKE}</b>\nInput: <code>${teks}</code>\n<i>(Mode uji tampilan menu Node.js — data sheet belum dimuat)</i>`
      ),
      { parse_mode: "HTML", ...kbSubKalender() }
    );
    return;
  }

  if (mode === "mumule") {
    CHAT_STATE[chatId] = { mode: null, tanggal_aktif: teks };
    bot.sendMessage(
      chatId,
      bersihkanTeks(
        `<b>${LABEL_MUMULE}</b>\nInput: <code>${teks}</code>\n<i>(Mode uji tampilan menu Node.js — data sheet belum dimuat)</i>`
      ),
      { parse_mode: "HTML", ...kbMenuUtama() }
    );
    return;
  }

  bot.sendMessage(chatId, "<b>mĕnu utama</b>", {
    parse_mode: "HTML",
    ...kbMenuUtama(),
  });
});

bot.on("callback_query", (query) => {
  if (!query || !query.id || KLIK_SUDAH_DIPROSES.has(query.id)) return;
  KLIK_SUDAH_DIPROSES.add(query.id);
  if (KLIK_SUDAH_DIPROSES.size > 5000) {
    const firstKey = KLIK_SUDAH_DIPROSES.values().next().value;
    KLIK_SUDAH_DIPROSES.delete(firstKey);
  }

  bot.answerCallbackQuery(query.id).catch(() => {});

  const chatId = query.message.chat.id;
  const data = query.data;

  if (data === "toggle_pepenget") {
    togglePepenget(chatId);
    bot
      .editMessageReplyMarkup(kbSubPitulungan(chatId).reply_markup, {
        chat_id: chatId,
        message_id: query.message.message_id,
      })
      .catch(() => {});
  } else if (data === "sub_pawukon") {
    const tgl = (CHAT_STATE[chatId] || {}).tanggal_aktif || "-";
    bot.sendMessage(
      chatId,
      bersihkanTeks(
        `<b>Pawukon</b>\nAcuan: <code>${tgl}</code>\n<i>(Menunggu integrasi data sheet)</i>`
      ),
      { parse_mode: "HTML", ...kbSubKalender() }
    );
  } else if (data === "sub_tumbuk_wuku") {
    const tgl = (CHAT_STATE[chatId] || {}).tanggal_aktif || "-";
    bot.sendMessage(
      chatId,
      bersihkanTeks(
        `<b>Tumbuk Wuku</b>\nAcuan: <code>${tgl}</code>\n<i>(Menunggu integrasi data sheet — 3 penanggalan: Jåwå, Hijriyaꞕ, Masèhi)</i>`
      ),
      { parse_mode: "HTML", ...kbSubKalender() }
    );
  }
});

bot.on("polling_error", (err) => {
  console.error("[Polling Error]:", err.message);
});

console.log("Bagian 1 Node.js (Menu & Teks Bot) aktif. Silakan uji di Telegram.");
