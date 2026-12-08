// Registre des appareils. L'état "approuvé" est décidé par la base (trigger + RPC),
// jamais par le client.
import { sb } from "./supabase.js";
import { state } from "./state.js";

const CLE = "onlyus.deviceKey";

function cleAppareil() {
  try {
    let k = localStorage.getItem(CLE);
    if (!k) { k = crypto.randomUUID(); localStorage.setItem(CLE, k); }
    return k;
  } catch {
    return null; // stockage indisponible : appareil non identifiable
  }
}

function libelle() {
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS"
    : /Windows/i.test(ua) ? "Windows" : /Mac/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "Appareil";
  const nav = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "navigateur";
  return `${os} · ${nav}`;
}

export async function enregistrerAppareil() {
  const cle = cleAppareil();
  if (!cle) throw new Error("Le stockage local est indisponible : impossible d'identifier cet appareil.");

  let { data, error } = await sb.from("devices").select("id, status, label")
    .eq("user_id", state.user.id).eq("device_key", cle).maybeSingle();
  if (error) throw error;

  if (!data) {
    const ins = await sb.from("devices")
      .insert({ device_key: cle, label: libelle(), user_agent: navigator.userAgent.slice(0, 300) })
      .select("id, status, label").single();
    if (ins.error) throw ins.error;
    data = ins.data;
  } else if (data.status === "approved") {
    await sb.from("devices").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
  }
  return data;
}

// Statut actuel de CET appareil ("revoked" si la ligne n'existe plus)
export async function statutAppareilActuel() {
  const cle = cleAppareil();
  const { data, error } = await sb.from("devices").select("status")
    .eq("user_id", state.user.id).eq("device_key", cle).maybeSingle();
  if (error) throw error;
  return data ? data.status : "revoked";
}

export async function listerAppareils() {
  const { data, error } = await sb.from("devices")
    .select("id, user_id, label, status, created_at, last_seen_at, profiles!devices_user_id_fkey(display_name)")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

export async function definirStatut(idAppareil, statut) {
  const { error } = await sb.rpc("set_device_status", { p_device_id: idAppareil, p_status: statut });
  if (error) throw error;
}

export const estCetAppareil = (id) => state.device && state.device.id === id;
