import express from "express";
import fs from "fs";
import path from "path";

const router = express.Router();

router.get("/:athlete", (req, res) => {
  try {
    const athlete = req.params.athlete;

    if (!athlete) {
      return res.status(400).json({ error: "Missing athlete name" });
    }

    const rankingPath = path.join(process.cwd(), "data", "ranking.json");

    if (!fs.existsSync(rankingPath)) {
      return res.status(404).json({ error: "ranking.json not found" });
    }

    const data = JSON.parse(fs.readFileSync(rankingPath, "utf8"));

    if (!data.ranking) {
      return res.status(500).json({ error: "No ranking data available" });
    }

    const entry = data.ranking.find((x) => x.athlete === athlete);

    if (!entry) {
      return res.json({ exists: false });
    }

    return res.json({
      exists: true,
      athlete,
      ...entry.last_activity
    });

  } catch (err) {
    console.error("❌ Error lastActivity:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
