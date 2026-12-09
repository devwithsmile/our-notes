export const MAX_PLUS_ONES = 999;
export const guestTotal = (entries) =>
  entries.reduce((total, entry) => total + 1 + (entry.plusOnes ?? 0), 0);
export const songCategories = ["Hindi", "Marathi", "Bhojpuri"];
export const linkCategories = ["Mehndi", "Haldi", "Sangeet", "Wedding"];
export function safeLink(value) {
  try {
    const url = new URL(value);
    return (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}
// Accept Spotify track URLs (including localized URLs) and mobile share links.
export function safeSpotifyLink(value) {
  if (typeof value !== "string" || value.length > 2048 || !safeLink(value))
    return false;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.port) return false;
  return (
    (url.hostname === "open.spotify.com" &&
      /^\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?track\/[a-zA-Z0-9]{22}\/?$/.test(
        url.pathname,
      )) ||
    (url.hostname === "spotify.link" &&
      /^\/[a-zA-Z0-9]+\/?$/.test(url.pathname))
  );
}
export function listEntry(kind, entry) {
  const { id, name, version } = entry;
  return {
    id,
    name,
    version,
    ...(kind === "songs" || kind === "links" || kind === "reels"
      ? { category: entry.category }
      : {}),
    ...(kind === "guests" ? { plusOnes: entry.plusOnes ?? 0 } : {}),
    ...(kind === "links" || kind === "reels" ? { url: entry.url } : {}),
    ...(kind === "reels" ? { tag: entry.tag || "" } : {}),
    ...(kind === "sangeet"
      ? {
          song: entry.song,
          ...(entry.audio
            ? {
                audio: {
                  id: entry.audio.id,
                  name: entry.audio.name,
                  type: entry.audio.type,
                  size: entry.audio.size,
                },
              }
            : {}),
          ...(entry.spotifyUrl ? { spotifyUrl: entry.spotifyUrl } : {}),
        }
      : {}),
  };
}
