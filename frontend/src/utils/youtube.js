const DOMINIOS_YOUTUBE_PERMITIDOS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extrai e valida o ID de 11 caracteres de uma URL oficial do YouTube.
 */
export function extrairVideoIdYouTube(url) {
  const urlLimpa = String(url || "").trim();
  if (!urlLimpa) return null;

  let parsed;
  try {
    parsed = new URL(urlLimpa);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!DOMINIOS_YOUTUBE_PERMITIDOS.has(host)) {
    return null;
  }

  const partes = parsed.pathname.split("/").filter(Boolean);
  let videoId = null;

  if (host === "youtu.be") {
    videoId = partes[0] || null;
  } else if (partes.length === 1 && partes[0] === "watch") {
    videoId = parsed.searchParams.get("v");
  } else if (partes.length >= 2 && (partes[0] === "shorts" || partes[0] === "embed")) {
    videoId = partes[1];
  }

  if (!videoId || !VIDEO_ID_REGEX.test(videoId)) {
    return null;
  }

  return videoId;
}

/**
 * Retorna URLs seguras (canônica, embed nocookie e thumbnail) a partir do ID validado.
 */
export function obterUrlsYouTube(url) {
  const videoId = extrairVideoIdYouTube(url);
  if (!videoId) return null;

  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}
