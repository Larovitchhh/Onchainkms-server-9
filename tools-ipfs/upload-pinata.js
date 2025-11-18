// upload-pinata.js
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import FormData from 'form-data';
import dotenv from 'dotenv';

dotenv.config();

const JWT = process.env.PINATA_JWT;
if (!JWT) {
  console.error("❌ Falta PINATA_JWT en .env");
  process.exit(1);
}

/**
 * Subir archivo a Pinata
 */
async function uploadFileToPinata(fileBuffer, fileName, mimeType) {
  const form = new FormData();
  form.append('file', fileBuffer, {
    filename: fileName,
    contentType: mimeType
  });

  const res = await axios.post(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    form,
    {
      maxContentLength: "Infinity",
      headers: {
        "Authorization": `Bearer ${JWT}`,
        ...form.getHeaders()
      }
    }
  );

  return res.data.IpfsHash; // CID
}

/**
 * Generar SVG dinámico si no hay imagen
 */
function generateSVG(activity) {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="100%" height="100%" fill="#0f172a"/>
    <text x="60" y="100" font-size="56" fill="#ffffff">OnchainKms</text>
    <text x="60" y="180" font-size="34" fill="#cbd5e1">KM: ${activity.km} — XP: ${activity.xp}</text>
    <text x="60" y="240" font-size="28" fill="#94a3b8">Streak: ${activity.streak ?? 0} días</text>
    <text x="60" y="300" font-size="28" fill="#94a3b8">Badge: ${activity.badge ?? ""}</text>
  </svg>`;
}

/**
 * Subida completa (imagen + metadata)
 */
async function main() {
  const activityArg = process.argv[2];
  const imagePath = process.argv[3] ?? null;

  if (!activityArg) {
    console.error("Uso: node upload-pinata.js '{\"km\":5,\"xp\":90}' [imagen]");
    process.exit(1);
  }

  const activity = JSON.parse(activityArg);

  // IMAGEN
  let imageBuffer, mimeType;

  if (imagePath) {
    imageBuffer = fs.readFileSync(imagePath);
    const ext = path.extname(imagePath).toLowerCase();
    if (ext === ".svg") mimeType = "image/svg+xml";
    else if (ext === ".png") mimeType = "image/png";
    else mimeType = "application/octet-stream";
  } else {
    const svg = generateSVG(activity);
    imageBuffer = Buffer.from(svg, "utf8");
    mimeType = "image/svg+xml";
  }

  console.log("📤 Subiendo imagen a Pinata...");
  const imageCid = await uploadFileToPinata(imageBuffer, "activity.svg", mimeType);

  // METADATA JSON
  const metadata = {
    name: "OnchainKms Activity",
    description: "Sport activity recorded onchain",
    image: `ipfs://${imageCid}`,
    properties: activity
  };

  const metadataBuffer = Buffer.from(JSON.stringify(metadata));

  console.log("📤 Subiendo metadata.json a Pinata...");
  const metadataCid = await uploadFileToPinata(
    metadataBuffer,
    "metadata.json",
    "application/json"
  );

  console.log("\n🎉 FINAL — LISTO PARA MINT");
  console.log("Image CID:", `ipfs://${imageCid}`);
  console.log("Metadata CID:", `ipfs://${metadataCid}`);
  console.log("metadataURI →", `ipfs://${metadataCid}`);
}

main().catch(err => {
  console.error("❌ ERROR:", err.response?.data ?? err);
});
