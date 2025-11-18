import axios from "axios";

export async function getFarcasterProfile(fid) {
  try {
    const url = `https://api.warpcast.com/v2/user-by-fid?fid=${fid}`;
    const resp = await axios.get(url);
    const user = resp.data?.result?.user;

    if (!user) return null;

    return {
      fid: user.fid,
      username: user.username,
      pfp: user.pfp?.url || null
    };
  } catch (err) {
    console.error("Error obteniendo perfil Farcaster:", err.message);
    return null;
  }
}

