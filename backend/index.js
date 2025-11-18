import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";
import cron from "node-cron";
import { getFarcasterProfile } from "./farcaster-profile.js";
import mintActivityRoute from "./routes/mintActivity.js";
import lastActivityRoute from "./routes/lastActivity.js";

// =======================================================
// 🔥 CARGAR .env DESDE EL DIRECTORIO CORRECTO
// =======================================================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.join(__dirname, ".env"),
});

console.log("🔐 MINTER_PRIVATE_KEY cargada?", !!process.env.MINTER_PRIVATE_KEY);

// =======================================================
// CONFIG SERVER
// =======================================================
const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// =======================================================
// STRAVA CONFIG
// =======================================================
const STRAVA_CLIENT_ID = process.env.STRAVA_CLIENT_ID;
const STRAVA_CLIENT_SECRET = process.env.STRAVA_CLIENT_SECRET;
let STRAVA_ACCESS_TOKEN = process.env.STRAVA_ACCESS_TOKEN;
let STRAVA_REFRESH_TOKEN = process.env.STRAVA_REFRESH_TOKEN;
let STRAVA_EXPIRES_AT = process.env.STRAVA_EXPIRES_AT;
const STRAVA_CLub_ID = process.env.STRAVA_CLUB_ID;

const DATA_PATH = path.join(__dirname, "data", "ranking.json");
const TOKENS_PATH = path.join(__dirname, "data", "tokens.json");
const ENV_PATH = path.join(__dirname, ".env");

// =======================================================
// GUARDAR NUEVOS TOKENS EN .ENV
// =======================================================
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

// =======================================================
// REFRESH TOKEN
// =======================================================
async function refreshAccessToken() {
  try {
    const res = await axios.post("https://www.strava.com/oauth/token", {
      client_id: STRAVA_CLIENT_ID,
      client_secret: STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: STRAVA_REFRESH_TOKEN,
    });

    saveTokensToEnv(res.data);
    fs.writeFileSync(TOKENS_PATH, JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.error("❌ Error refrescando token:", err.response?.data || err);
  }
}

// =======================================================
// /exchange_token
// =======================================================
app.get("/exchange_token", async (req, res) => {
  try {
    const code = req.query.code;
    if (!code) return res.status(400).send("Falta parámetro code");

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

    fs.writeFileSync(TOKENS_PATH, JSON.stringify(data, null, 2));
    saveTokensToEnv(data);

    res.send("<h2>Tokens generados con éxito 🎉</h2>");
  } catch (err) {
    res.status(500).json({ error: "Error intercambiando código", details: err });
  }
});

// =======================================================
// FETCH STRAVA RANKING
// =======================================================
async function fetchStravaRanking() {
  try {
    const now = Math.floor(Date.now() / 1000);
    if (!STRAVA_ACCESS_TOKEN || now >= STRAVA_EXPIRES_AT) {
      await refreshAccessToken();
    }

    const response = await axios.get(
      `https://www.strava.com/api/v3/clubs/${STRAVA_CLub_ID}/activities?per_page=200`,
      { headers: { Authorization: `Bearer ${STRAVA_ACCESS_TOKEN}` } }
    );

    const activities = response.data;
    const rankingMap = {};

    for (const act of activities) {
      const athleteName = act.athlete?.firstname || "Desconocido";
      const distanceKm = (act.distance || 0) / 1000;

      let rawType = (act.sport_type || act.type || "").toLowerCase().trim();
      rawType = rawType.split(",")[0].split(" ")[0];

      let multiplier = 1;
      if (["run", "walk", "hike", "trailrun", "hiking"].includes(rawType)) multiplier = 5;
      else if (["mountainbikeride", "gravelride", "ebikeride", "emtb"].includes(rawType)) multiplier = 2;
      else if (["ride", "roadride", "virtualride"].includes(rawType)) multiplier = 1;
      else if (["swim", "swimming"].includes(rawType)) multiplier = 10;

      const xp = distanceKm * multiplier;

      if (!rankingMap[athleteName]) {
        rankingMap[athleteName] = {
          distance_km: 0,
          xp: 0,
          last_activity: null
        };
      }

      rankingMap[athleteName].distance_km += distanceKm;
      rankingMap[athleteName].xp += xp;

      if (!rankingMap[athleteName].last_activity) {
        rankingMap[athleteName].last_activity = {
          id: act.id,
          km: +distanceKm.toFixed(2),
          xp: Math.round(xp),
          type: rawType,
          timestamp: act.start_date
        };
      }
    }

    const ranking = Object.entries(rankingMap)
      .map(([athlete, v]) => ({
        athlete,
        distance_km: +v.distance_km.toFixed(2),
        xp: Math.round(v.xp),
        last_activity: v.last_activity
      }))
      .sort((a, b) => b.xp - a.xp);

    const data = {
      updated_at: new Date().toISOString(),
      ranking
    };

    fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
    return data;

  } catch (err) {
    console.error("❌ Error ranking:", err);
    return null;
  }
}

cron.schedule("*/30 * * * *", () => fetchStravaRanking());

// =======================================================
// API ranking
// =======================================================
app.get("/api/ranking", async (req, res) => {
  try {
    if (fs.existsSync(DATA_PATH)) {
      const cache = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
      const ageMinutes = (Date.now() - new Date(cache.updated_at).getTime()) / 60000;
      if (ageMinutes < 30 && cache.ranking.length) return res.json(cache);
    }

    const fresh = await fetchStravaRanking();
    if (fresh) return res.json(fresh);

    res.status(500).json({ error: "No se pudo actualizar" });
  } catch (err) {
    res.status(500).json({ error: "Internal error" });
  }
});

// =======================================================
// FARCASTER PROFILE
// =======================================================
app.get("/farcaster-profile/:fid", async (req, res) => {
  const fid = req.params.fid;
  const data = await getFarcasterProfile(fid);

  if (!data) return res.status(404).json({ error: "Perfil no encontrado" });
  res.json(data);
});

// =======================================================
// ACTIVAR MINT
// =======================================================
console.log("🔗 Cargando ruta /mint-activity…");
app.use("/mint-activity", mintActivityRoute);

// =======================================================
// ACTIVAR NUEVA RUTA: LAST ACTIVITY
// =======================================================
console.log("🔗 Cargando ruta /api/last-activity…");
app.use("/api/last-activity", lastActivityRoute);

// =======================================================
// ⚡ FARCASTER POST_URL ENDPOINT (vNext) — GET + POST ⚡
// =======================================================

const framePayload = {
  version: "vNext",
  image: "https://onchainkms.baseminiapps.com/og.png",
  buttons: [
    {
      label: "Ver Ranking",
      action: "link",
      target: "https://onchainkms.baseminiapps.com/miniapp?screen=ranking"
    },
    {
      label: "Mi Actividad",
      action: "link",
      target: "https://onchainkms.baseminiapps.com/miniapp?screen=activity"
    },
    {
      label: "Mint XP",
      action: "link",
      target: "https://onchainkms.baseminiapps.com/miniapp?screen=mint"
    }
  ]
};

// Validator usa GET
app.get("/api/frame", (req, res) => {
  res.status(200).json(framePayload);
});

// Frames usan POST en producción
app.post("/api/frame", (req, res) => {
  res.status(200).json(framePayload);
});

// =======================================================
// FRONTEND
// =======================================================
app.use(express.static(path.join(__dirname, "../frontend/build")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/build", "index.html"));
});

// =======================================================
// START SERVER
// =======================================================
app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Servidor OnchainKMS corriendo en puerto ${PORT}`);
  fetchStravaRanking();
});
