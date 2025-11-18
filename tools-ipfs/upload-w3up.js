// upload-w3up.js
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { createUcantoClient } from "@web3-storage/w3up-client";
import { fromString } from "@web3-storage/keyclient";

dotenv.config();

const API_KEY = process.env.NFT_STORAGE_KEY;

if (!API_KEY) {
  console.error("❌ Falta NFT_STORAGE_KEY en .env");
  process.exit(1);
}

/**
 * Crear cliente W3UP usando tu API KEY corta
 */
async function createClient() {
  const principal = fromString(API_KEY); // ← convierte key corta en identidad UCAN
  const client = await createUcantoClient({ principal });
  return client;
}

/**
 * Subir archivo buffer a w3up
 */
async function uploadFile(client, buffer, name, mime) {
  const file = new File([buffer], name, { type: mime });

  const uploadRes = await client.uploadFile(file);

  return uploadRes.toString(); // devuelve el CID
}

/**
 * SVG dinámico
 */
function generateSVG(activity) {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="100%" height="100%" fill="#0f172a"/>
    <text x="60" y="100" font-size="56" fill="#ffffff">OnchainKms</text>
    <text x="60" y="180" font-size="34" fill="#cbd5e1">KM: ${activity.km} · XP: ${activity.xp}</text>
    <text x="60" y="240" font-size="28" fill="#94a3b8">Streak: ${activity.streak ?? 0} días</text>
    <text x="60" y="300" font-size="28" fill="#94a3b8">Badge: ${activity.badge ?? ""}</text>
  </svg>`;
}

async function main() {
  try {
    const activityArg = process.argv[2];
    const imagePath = process.argv[3] ?? null;

    if (!activityArg) {
      console.error("Uso: node upload-w3up.js '{\"km\":5,\"xp\":90}' [imagen.svg]");
      process.exit(1);
    }

    const activity = JSON.parse(activityArg);
    const client = await createClient();

    // Imagen
    let buffer, mime;

    if (imagePath) {
      buffer = fs.readFileSync(imagePath);
      const ext = path.extname(imagePath).toLowerCase();
      mime =
        ext === ".svg"
          ? "image/svg+xml"
          : ext === ".png"
          ? "image/png"
          : "application/octet-stream";
    } else {
      const svg = generateSVG(activity);
      buffer = Buffer.from(svg, "utf8");
      mime = "image/svg+xml";
    }

    console.log("📤 Subiendo imagen...");
    const imageCid = await uploadFile(client, buffer, "activity.svg", mime);

    // Metadata JSON
    const metadata = {
      name: "OnchainKms Activity",
      description: "Activity recorded onchain",
      image: `ipfs://${imageCid}`,
      properties: activity,
    };

    console.log("📤 Subiendo metadata.json...");
    const metaBuffer = Buffer.from(JSON.stringify(metadata), "utf8");
    const metadataCid = await uploadFile(
      client,
      metaBuffer,
      "metadata.json",
      "application/json"
    );

    console.log("\n🎉 FINAL — LISTO PARA MINT");
    console.log("Image:", `ipfs://${imageCid}`);
    console.log("Metadata:", `ipfs://${metadataCid}`);
    console.log("metadataURI:", `ipfs://${metadataCid}`);
  } catch (err) {
    console.error("❌ Error fatal:", err);
  }
}

main();
