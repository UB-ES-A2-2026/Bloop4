/** Client de /api/seller/hours: horari d'atenció del venedor (US-17). */
import { request } from './http';

/** @returns [{ weekday: 1–7, hour: 0–23 }] hores en què el venedor no atén */
export async function fetchBlockedHours({ signal } = {}) {
  const { data } = await request('/seller/hours', { signal, shape: 'object' });
  return data.blocked;
}

/** Desa totes les hores bloquejades (substitueix les anteriors). @returns les que queden */
export async function saveBlockedHours(blocked) {
  const { data } = await request('/seller/hours', { method: 'PUT', body: { blocked }, shape: 'object' });
  return data.blocked;
}
