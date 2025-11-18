// upload-to-ipfs.js
import fs from 'fs';
import path from 'path';
import { NFTStorage, File } from 'nft.storage';
import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.NFT_STORAGE_KEY;
if (!API_KEY) {
  console.error("❌ Falta NFT_STORAGE_KEY en .env");
  process.exit(1);
}

// Cliente oficial
const client = new NFTStorage({ token: API_KEY });

/**
 * Convierte una imagen local en nft.storage File
 */
async function loadLocalImage(filePath) {
  const buffer = await fs.promises.readFile(filePath);
  const filename = path.basename(filePath);

  let mime = "application/octet-stream";
  if (filename.endsWith(".svg")) mime = "image/svg+xml";
  else if (filename.endsWith(".png")) mime = "image/png";
  else if (filename.endsWith(".jpg") || filename.endsWith(".jpeg"))
    mime = "image/jpeg";

  return new File([buffer], filename, { type: mime });
}

/**
 * SVG generado dinámicamente si no hay imagen
 */
function generateSvg(activity) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="100%" height="100%" fill="#0f172a"/>
  <text x="60" y="100" font-size="56" fill="#ffffff">OnchainKms</text>
  <text x="60" y="180" font-size="34" fill="#cbd5e1">KM: ${activity.km} — XP: ${activity.xp}</text>
  <text x="60" y="240" font-size="28" fill="#94a3b8">Streak: ${activity.streak ?? 0} days</text>
  <text x="60" y="300" font-size="28" fill="#94a3b8">Badge: ${activity.badge ?? ''}</text>
</svg>`;
}

/**
 * SUBIDA COMPLETA A IPFS (imagen + JSON en una llamada)
 */
async function upload(activity, imagePath = null) {
  let imageFile;

  if (imagePath) {
    imageFile = await loadLocalImage(imagePath);
  } else {
    const svg = generateSvg(activity);
    imageFile = new File([svg], "activity.svg", { type: "image/svg+xml" });
  }

  console.log("📤 Subiendo NFT (imagen + metadata) a nft.storage...");

  const metadata = await client.store({
    name: `OnchainKms Activity`,
    description: "Activity recorded onchain by OnchainKms",
    image: imageFile,
    properties: {
      km: activity.km,
      xp: activity.xp,
      streak: activity.streak ?? 0,
      badge: activity.badge ?? "",
      stravaId: activity.stravaId ?? ""
    }
  });

  console.log("✔ SUBIDO correctamente");
  console.log("Metadata CID:", metadata.ipnft);
  console.log("Gateway URL:", `https://ipfs.io/ipfs/${metadata.ipnft}/metadata.json`);
  console.log("metadataURI para el contrato:", `ipfs://${metadata.ipnft}/metadata.json`);

  return metadata;
}

/**
 * CLI
 */
if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    try {
      const activityArg = process.argv[2];
      const imagePath = process.argv[3] ?? null;

      if (!activityArg) {
        console.error("Uso:");
        console.error(`node upload-to-ipfs.js '{"km":5.3,"xp":90}' [imagen.svg]`);
        process.exit(1);
      }

      const activity = JSON.parse(activityArg);
      await upload(activity, imagePath);
    } catch (err) {
      console.error("❌ Error:", err);
    }
  })();
}
