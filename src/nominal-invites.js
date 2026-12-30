// Shared nominal invitation primitives. Tokens are bearer credentials.
export function newNominalToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join("");
}

export function nominalEnabled(event) {
  return Number(event?.nominal_enabled) === 1 && event.rsvp_mode === "list";
}

export async function ensureNominalToken(env, event, guestId) {
  if (!nominalEnabled(event)) return null;
  const token = newNominalToken();
  await env.DB.prepare("UPDATE guests SET nominal_token = ? WHERE id = ? AND event_id = ? AND deleted_at IS NULL AND nominal_token IS NULL").bind(token, guestId, event.id).run();
  const row = await env.DB.prepare("SELECT nominal_token FROM guests WHERE id = ? AND event_id = ? AND deleted_at IS NULL").bind(guestId, event.id).first();
  return row?.nominal_token || null;
}

export async function findNominalGuest(env, event, token) {
  if (!nominalEnabled(event) || !/^[a-f0-9]{48}$/.test(String(token || ""))) return null;
  return env.DB.prepare("SELECT * FROM guests WHERE event_id = ? AND nominal_token = ? AND deleted_at IS NULL LIMIT 1").bind(event.id, token).first();
}

export function nominalDisplayName(guest) {
  const custom = String(guest.nominal_display_name || "").trim();
  if (custom) return custom;
  const name = String(guest.primary_name || "").trim();
  const members = Array.isArray(guest.members) ? guest.members.filter(m => !m.deleted_at) : [];
  const capacity = Number(guest.max_adults_allowed || 0) + Number(guest.max_children_allowed || 0);
  return Math.max(members.length, capacity, Number(guest.max_people_allowed || 0)) > 1 ? name + " e família" : name;
}

export function nominalInviteLink(event, token) {
  if (!nominalEnabled(event) || !token || !event.nominal_invite_url) return null;
  try {
    const url = new URL(event.nominal_invite_url);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    url.searchParams.set("convite", token);
    return url.href;
  } catch { return null; }
}
