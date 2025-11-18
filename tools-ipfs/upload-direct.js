import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.NFT_STORAGE_KEY;
if (!API_KEY) {
  console.error("❌ Falta NFT_STORAGE_KEY en .env");
  process.exit(1);
}

function encodeJson(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8');
}

function generateSVG(activity) {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="100%" height="100%" fill="#0f172a"/>
    <text x="60" y="100" font-size="56" fill="#ffffff">OnchainKms</text>
    <text x="60" y="180" font-size="34" fill="#cbd5e1">KM: ${activity.km} — XP: ${activity.xp}</text>
    <text x="60" y="240" font-size="28" fill="#94a3b8">Streak: ${activity.streak ?? 0} days</text>
    <text x="60" y="300" font-size="28" fill="#94a3b8">Badge: ${activity.badge ?? ''}</text>
  </svg>`;
}

async function uploadFile(buffer, mimeType) {
  const res = await fetch("https://api.nft.storage/upload", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${API_KEY}`,
      "Content-Type": mimeType
    },
    body: buffer
  });

  const json = await res.json();
  if (!json.ok) {
    console.error("❌ Error del servidor:", json);
    throw new Error("Upload failed");
  }

  return json.value.cid;
}

(async () => {
  try {
    const activityArg = process.argv[2];
    if (!activityArg) {
      console.error("Uso: node upload-direct.js '{\"km\":5,\"xp\":90}'");
      process.exit(1);
    }

    const act = JSON.parse(activityArg);

    // 1) Imagen SVG generada
    const svg = generateSVG(act);
    const svgBuffer = Buffer.from(svg, "utf8");

    console.log("📤 Subiendo imagen...");
    const imageCid = await uploadFile(svgBuffer, "image/svg+xml");

    // 2) Metadata JSON
    const metadata = {
      name: "OnchainKms Activity",
      description: "Activity recorded onchain",
      image: `ipfs://${imageCid}`,
      properties: act
    };

    console.log("📤 Subiendo metadata...");
    const metaBuffer = encodeJson(metadata);
    const metaCid = await uploadFile(metaBuffer, "application/json");

    console.log("🎉 FIN — LISTO PARA MINT");
    console.log("Image:", `ipfs://${imageCid}`);
    console.log("Metadata:", `ipfs://${metaCid}`);
    console.log("metadataURI →", `ipfs://${metaCid}`);

  } catch (err) {
    console.error("❌ Error fatal:", err);
  }
})();
