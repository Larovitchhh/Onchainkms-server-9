import React, { useEffect, useState } from "react";
import { sdk } from "@farcaster/miniapp-sdk";
import NewThemeWrapper from "./layouts/NewThemeWrapper";

const ATHLETE_NAME = "Javier Fernan"; 

function App() {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [minting, setMinting] = useState(false);
  const [mintMsg, setMintMsg] = useState("");
  const [lastTx, setLastTx] = useState(null);

  const [manualAddressOpen, setManualAddressOpen] = useState(false);
  const [manualAddress, setManualAddress] = useState(
    localStorage.getItem("onchainkms_address") || ""
  );
  const [manualError, setManualError] = useState("");

  const isValidEth = (addr) => /^0x[a-fA-F0-9]{40}$/.test(String(addr || ""));

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    fetch("/api/ranking")
      .then((res) => res.json())
      .then(async (data) => {
        let items = [];

        if (Array.isArray(data)) items = data;
        else if (Array.isArray(data.ranking)) items = data.ranking;
        else if (data && typeof data === "object") {
          items = Object.entries(data).map(([user, kms]) => {
            if (typeof kms === "object" && ("athlete" in kms || "distance_km" in kms)) {
              return kms;
            }
            return { athlete: user, distance_km: Number(kms) || 0 };
          });
        }

        setRanking(items);
        setLoading(false);

        try {
          await sdk?.ready?.();
          await sdk?.actions?.ready?.();
        } catch (err) {
          console.error("SDK ready error:", err);
        }
      })
      .catch((err) => {
        console.error("Ranking error:", err);
        setLoading(false);
      });
  }, []);

  const fetchLastActivity = async () => {
    try {
      setMintMsg("🔎 Buscando tu última actividad…");
      const encoded = encodeURIComponent(ATHLETE_NAME);
      const res = await fetch(`/api/last-activity/${encoded}`);
      const data = await res.json();

      if (!data.exists) {
        setMintMsg("❌ No se encontró tu última actividad.");
        return null;
      }

      setMintMsg(`Última actividad: ${data.km} km — ${data.type}`);
      return data;
    } catch (err) {
      console.error("fetchLastActivity error:", err);
      setMintMsg("❌ Error obteniendo actividad");
      return null;
    }
  };

  const sendMintWithAddress = async (address) => {
    setMintMsg("📡 Obteniendo actividad…");
    const activity = await fetchLastActivity();

    if (!activity) {
      setMinting(false);
      return;
    }

    const payload = {
      address,
      km: Number(activity.km) || 0,
      xp: Number(activity.xp) || Math.floor((Number(activity.km) || 0) * 10),
      stravaId: activity.id ? String(activity.id) : String(Date.now()),
      type: activity.type || "activity",
      timestamp: activity.timestamp || new Date().toISOString(),
    };

    setMintMsg("🛠 Enviando mint…");

    const res = await fetch("/mint-activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await res.json();

    if (res.ok && json.success) {
      setLastTx(json.txHash);
      setMintMsg("✅ Mint enviado: " + json.txHash);
    } else {
      setMintMsg("❌ Error: " + (json.error || "falló el mint"));
    }

    setMinting(false);
  };

  const submitManualAddress = async () => {
    if (!isValidEth(manualAddress)) {
      setManualError("Dirección inválida (debe ser 0x + 40 hex)");
      return;
    }

    localStorage.setItem("onchainkms_address", manualAddress);
    setManualError("");
    setManualAddressOpen(false);

    await sendMintWithAddress(manualAddress);
  };

  const handleMint = async () => {
    try {
      setMinting(true);
      setMintMsg("🔄 Solicitando dirección de wallet…");

      let address = null;

      try {
        await sdk?.ready?.();
        await sdk?.wallet?.ready?.();
        address = await sdk?.wallet?.requestAddress?.();
      } catch (err) {
        console.warn("SDK wallet error:", err);
      }

      if (address) return sendMintWithAddress(address);

      if (manualAddress && isValidEth(manualAddress)) {
        return sendMintWithAddress(manualAddress);
      }

      setMintMsg("Por favor introduce tu dirección ETH.");
      setManualAddressOpen(true);
    } catch (err) {
      console.error("handleMint error:", err);
      setMintMsg("❌ " + err.message);
      setMinting(false);
    }
  };

  if (showSplash) {
    return (
      <NewThemeWrapper>
        <div className="flex flex-col items-center justify-center h-screen">
          <img src="/logo.png" alt="logo" className="h-48 animate-float animate-glow" />
        </div>
      </NewThemeWrapper>
    );
  }

  if (loading) {
    return (
      <NewThemeWrapper>
        <div className="flex flex-col items-center mt-10">
          <img src="/logo.png" alt="logo" className="h-32 animate-glow" />
          <p className="text-textSecondary mt-3">Cargando ranking...</p>
        </div>
      </NewThemeWrapper>
    );
  }

  return (
    <NewThemeWrapper>

      {manualAddressOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white p-5 rounded-xl max-w-sm w-full shadow-xl text-black">

            <h3 className="font-bold mb-2 text-lg">Introduce tu dirección ETH</h3>

            <input
              value={manualAddress}
              onChange={(e) => setManualAddress(e.target.value)}
              placeholder="0x..."
              className="w-full p-2 border rounded mb-2 text-black"
            />

            {manualError && (
              <p className="text-red-600 text-sm mb-2">{manualError}</p>
            )}

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setManualAddressOpen(false)}
                className="px-3 py-1 rounded border"
              >
                Cancelar
              </button>

              <button
                onClick={submitManualAddress}
                className="px-3 py-1 rounded bg-blue-600 text-white"
              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOGO */}
      <div className="flex flex-col items-center justify-center mt-6 mb-4">
        <img
          src="/logo.png"
          alt="OnchainKMS Logo"
          className="h-28 w-auto animate-float animate-glow drop-shadow-[0_0_25px_rgba(0,82,255,0.8)] mb-4"
        />
      </div>

      {/* BOTÓN MINT */}
      <div className="flex flex-col items-center mb-4">
        <button
          onClick={handleMint}
          disabled={minting}
          style={{
            padding: "12px 20px",
            background: minting ? "#555" : "#1259ff",
            color: "white",
            borderRadius: "10px",
            fontWeight: "bold",
            boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
            fontSize: "18px",
            cursor: minting ? "not-allowed" : "pointer",
            marginBottom: "10px",
          }}
        >
          {minting ? "⏳ Minting..." : "✨ Mint Last Activity"}
        </button>

        {mintMsg && (
          <p className="text-textSecondary text-sm mt-1 text-center px-4">
            {mintMsg}
          </p>
        )}

        {lastTx && (
          <p className="text-textSecondary text-sm mt-1 text-center px-4">
            Tx:{" "}
            <a
              href={`https://base.etherscan.io/tx/${lastTx}`}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {lastTx}
            </a>
          </p>
        )}
      </div>

      {/* BOTÓN STRAVA */}
      <div className="flex flex-col items-center mt-2 mb-6">
        <button
          onClick={() =>
            sdk?.actions?.openUrl
              ? sdk.actions.openUrl("https://www.strava.com/clubs/onchainkms")
              : window.open("https://www.strava.com/clubs/onchainkms", "_blank")
          }
          style={{
            padding: "10px 18px",
            background: "#fc4c02",
            color: "white",
            borderRadius: "8px",
            fontWeight: "bold",
            marginBottom: "20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
            fontSize: "16px",
            border: "none",
            cursor: "pointer",
          }}
        >
          🚴 Únete al Club OnchainKMS en Strava
        </button>
      </div>

      {/* RANKING */}
      <div className="card-glass p-6 text-center">
        <ul className="space-y-3">
          {ranking.map((entry, idx) => {
            const athlete =
              entry.athlete ?? entry.name ?? entry.user ?? `Usuario ${idx + 1}`;
            const kms = Number(entry.distance_km ?? entry.kms ?? 0);
            const xp = entry.xp ?? Math.floor(kms * 10);

            return (
              <li
                key={athlete + idx}
                className="flex justify-between items-center p-3 rounded-lg bg-white/5 hover:bg-white/10 transition"
              >
                <span className="text-textPrimary flex items-center gap-2">
                  {idx === 0 && "🥇"}
                  {idx === 1 && "🥈"}
                  {idx === 2 && "🥉"}
                  {athlete}
                </span>

                <div className="flex flex-col items-end">
                  <span className="text-baseBlueLight font-semibold">
                    {kms.toFixed(2)} km
                  </span>

                  <div className="w-24 bg-white/10 rounded-full h-2 mt-1">
                    <div
                      className="xp-bar"
                      style={{
                        width: `${Math.min((xp / 1000) * 100, 100)}%`,
                      }}
                    ></div>
                  </div>

                  <span className="text-xpGold text-sm font-mono mt-1">
                    {xp} XP
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </NewThemeWrapper>
  );
}

export default App;
