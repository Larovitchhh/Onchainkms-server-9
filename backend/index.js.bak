// === index.js FIXED VERSION ===
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";
import cron from "node-cron";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Config Strava
const STRAVA_CLIENT_ID = process.env.STRAVA_CLIENT_ID;
const STRAVA_CLIENT_SECRET = process.env.STRAVA_CLIENT_SECRET;
let STRAVA_ACCESS_TOKEN = process.env.STRAVA_ACCESS_TOKEN;
let STRAVA_REFRESH_TOKEN = process.env.STRAVA_REFRESH_TOKEN;
let STRAVA_EXPIRES_AT = process.env.STRAVA_EXPIRES_AT;
const STRAVA_CLUB_ID = process.env.STRAVA_CLUB_ID;

// Paths
const DATA_PATH = path.join(__dirname, "data", "ranking.json");
const TOKENS_PATH = path.join(__dirname, "data", "tokens.json");
const ENV_PATH = path.join(__dirname, ".env");

// ------------------------------
// 🔄 Guardar tokens en .env
// ------------------------------
function saveTokensToEnv(data) {
  let env = fs.readFileSync(ENV_PATH, "utf8");
  env = env.replace(/STRAVA_ACCESS_TOKEN=.*/g, `STRAVA_ACCESS_TOKEN=${data.access_token}`);
  env = env.replace(/STRAVA_REFRESH_TOKEN=.*/g, `STRAVA_REFRESH_TOKEN=${data.refresh_token}`);
  env = env.replace(/STRAVA_EXPIRES_AT=.*/g, `STRAVA_EXPIRES_AT=${data.expires_at}`);
  fs.writeFileSync(ENV_PATH, env);

  STRAVA_ACCESS_TOKEN = data.access_token;
  STRAVA_REFRESH_TOKEN = data.refresh_token;
  STRAVA_EXPIRES_AT = data.expires_at;

  console.log("💾 Tokens actualizados en .env correctamente");
}

// ------------------------------
// 🔄 Refrescar access token
// ------------------------------
async function refreshAccessToken() {
  try {
    const res = await axios.post("https://www.strava.com/oauth/token", {
      client_id: STRAVA_CLIENT_ID,
      client_secret: STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: STRAVA_REFRESH_TOKEN
    });

    console.log("🔁 Nuevo token refrescado");
    saveTokensToEnv(res.data);
    fs.writeFileSync(TOKENS_PATH, JSON.stringify(res.data, null, 2));

  } catch (err) {
    console.error("❌ Error al refrescar token:", err.response?.data || err.message);
  }
}

// ------------------------------
// 📥 /exchange_token
// ------------------------------
app.get("/exchange_token", async (req, res) => {
  try {
    const code = req.query.code;
    if (!code) return res.status(400).send("Falta parámetro code");

    console.log("🔄 Recibiendo code de Strava:", code);

    const tokenResponse = await axios.post(
      "https://www.strava.com/oauth/token",
      null,
      {
        params: {
          client_id: STRAVA_CLIENT_ID,
          client_secret: STRAVA_CLIENT_SECRET,
          code,
          grant_type: "authorization_code",
        },
      }
    );

    const data = tokenResponse.data;
    console.log("✅ Tokens recibidos correctamente");

    fs.writeFileSync(TOKENS_PATH, JSON.stringify(data, null, 2));
    console.log("💾 Tokens guardados en tokens.json");

    saveTokensToEnv(data);

    res.send(`<h2>Tokens generados con éxito 🎉</h2>`);
  } catch (err) {
    console.error("❌ Error en /exchange_token:", err.response?.data || err);
    res.status(500).json({ error: "Error intercambiando código", details: err.response?.data || err });
  }
});

// ------------------------------
// 📊 Obtener ranking desde Strava
// ------------------------------
async function fetchStravaRanking() {
  console.log("⏳ Actualizando ranking desde Strava...");

  try {
    const now = Math.floor(Date.now() / 1000);
    if (!STRAVA_ACCESS_TOKEN || now >= STRAVA_EXPIRES_AT) {
      console.log("🔁 Token expirado, refrescando...");
      await refreshAccessToken();
    }

    const response = await axios.get(
      `https://www.strava.com/api/v3/clubs/${STRAVA_CLUB_ID}/activities?per_page=200`,
      { headers: { Authorization: `Bearer ${STRAVA_ACCESS_TOKEN}` } }
    );

    const activities = response.data;
    const rankingMap = {};

    for (const act of activities) {
      const athleteName = act.athlete?.firstname || "Desconocido";
      const distanceKm = (act.distance || 0) / 1000;

      let rawType = (act.sport_type || act.type || "").toLowerCase().trim();
      if (rawType.includes(",")) rawType = rawType.split(",")[0].trim();
      if (rawType.includes(" ")) rawType = rawType.split(" ")[0].trim();

      let multiplier = 1;
      if (["run","walk","hike","trailrun","hiking"].includes(rawType)) multiplier = 5;
      else if (["mountainbikeride","gravelride","ebikeride","emtb","crosscountryride"].includes(rawType)) multiplier = 2;
      else if (["ride","roadride","virtualride"].includes(rawType)) multiplier = 1;
      else if (["swim","swimming"].includes(rawType)) multiplier = 10;

      const xp = distanceKm * multiplier;
      if (!rankingMap[athleteName]) rankingMap[athleteName] = { distance_km: 0, xp: 0 };

      rankingMap[athleteName].distance_km += distanceKm;
      rankingMap[athleteName].xp += xp;
    }

    const ranking = Object.entries(rankingMap)
      .map(([athlete, v]) => ({ athlete, distance_km: +v.distance_km.toFixed(2), xp: Math.round(v.xp) }))
      .sort((a, b) => b.xp - a.xp);

    const data = { updated_at: new Date().toISOString(), ranking };
    fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
    console.log(`✅ Ranking actualizado (${ranking.length} atletas)`);

    return data;
  } catch (err) {
    console.error("❌ Error obteniendo datos:", err.response?.data || err.message);
    return null;
  }
}

// Cron cada 30 min
cron.schedule("*/30 * * * *", () => fetchStravaRanking());

// API
app.get("/api/ranking", async (req, res) => {
  try {
    if (fs.existsSync(DATA_PATH)) {
      const cache = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
      const ageMinutes = (Date.now() - new Date(cache.updated_at).getTime()) / 60000;
      if (ageMinutes < 30 && cache.ranking.length) return res.json(cache);
    }

    const fresh = await fetchStravaRanking();
    if (fresh) return res.json(fresh);
    res.status(500).json({ error: "No se pudo actualizar el ranking" });
  } catch (err) {
    res.status(500).json({ error: "Internal error" });
  }
});

// Status
app.get("/status", (req, res) => {
  res.json({ status: "ok", updated: fs.existsSync(DATA_PATH) ? fs.statSync(DATA_PATH).mtime : null });
});

// SPA fallback
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Servidor OnchainKMS corriendo en puerto ${PORT}`);
  fetchStravaRanking();
});
