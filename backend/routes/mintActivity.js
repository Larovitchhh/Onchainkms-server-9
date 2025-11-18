// === mintActivity.js (VERSIÓN ESTABLE) ===

import express from "express";
import { ethers } from "ethers";

const router = express.Router();

const CONTRACT_ADDRESS = "0xd26Ac738788CB989E47EA0ab05A356CEa9726d3a";

const ABI = [
  {
    "inputs": [
      { "internalType": "address", "name": "to", "type": "address" },
      { "internalType": "uint256", "name": "km", "type": "uint256" },
      { "internalType": "uint256", "name": "xp", "type": "uint256" },
      { "internalType": "string", "name": "stravaId", "type": "string" },
      { "internalType": "string", "name": "metadataURI", "type": "string" }
    ],
    "name": "mintActivity",
    "outputs": [
      { "internalType": "uint256", "name": "", "type": "uint256" }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

const PRIVATE_KEY = process.env.MINTER_PRIVATE_KEY;
if (!PRIVATE_KEY) console.error("❌ Missing MINTER_PRIVATE_KEY");

const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
const signer = new ethers.Wallet(PRIVATE_KEY, provider);
const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);

router.post("/", async (req, res) => {
  try {
    const { address, km, xp, stravaId, type, timestamp } = req.body;

    if (!address) {
      return res.status(400).json({ error: "Missing address" });
    }

    const kmNum = Math.floor(Number(km) || 0);
    const xpNum = Math.floor(Number(xp) || 0);
    const stravaIdStr = stravaId ? String(stravaId) : `strava-${Date.now()}`;

    console.log("🚀 mintActivity:", { address, kmNum, xpNum, stravaIdStr });

    const metadata = {
      name: `OnchainKMS Activity #${stravaIdStr}`,
      description: `Activity minted from OnchainKMS. Type: ${type || "activity"}, km: ${kmNum}, xp: ${xpNum}`,
      attributes: [
        { trait_type: "km", value: kmNum },
        { trait_type: "xp", value: xpNum },
        { trait_type: "type", value: type || "activity" },
        { trait_type: "timestamp", value: timestamp || new Date().toISOString() }
      ],
      external_url: "https://onchainkms.baseminiapps.com"
    };

    const metadataJson = JSON.stringify(metadata);
    const metadataURI = `data:application/json;base64,${Buffer.from(metadataJson).toString("base64")}`;

    // === PRE-CHECK PARA EVITAR CRASHEOS ===
    try {
      await contract.estimateGas.mintActivity(address, kmNum, xpNum, stravaIdStr, metadataURI);
    } catch (e) {
      console.error("❌ Revert detectado (estimateGas):", e);
      return res.status(400).json({
        success: false,
        error: "Contract reverted",
        details: e.shortMessage || e.message || String(e)
      });
    }

    // === EJECUCIÓN REAL ===
    const tx = await contract.mintActivity(address, kmNum, xpNum, stravaIdStr, metadataURI);

    console.log("📨 Tx enviada:", tx.hash);

    const receipt = await tx.wait();
    console.log("✅ Mint completado:", receipt.transactionHash);

    res.json({
      success: true,
      txHash: tx.hash,
      metadataURI
    });

  } catch (err) {
    console.error("❌ Error minting:", err);
    res.status(500).json({
      error: err?.message || String(err)
    });
  }
});

export default router;
