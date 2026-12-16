/** Client de /api/seller/closed-days: festius i vacances del venedor (US-18). */
import { request } from './http';

/** @returns ['AAAA-MM-DD', …] tots els dies tancats del venedor */
export async function fetchClosedDays({ signal } = {}) {
  const { data } = await request('/seller/closed-days', { signal, shape: 'object' });
  return data.days;
}

/** Desa els dies tancats d'avui en endavant (substitueix els anteriors). @returns tots els dies tancats */
export async function saveClosedDays(days) {
  const { data } = await request('/seller/closed-days', { method: 'PUT', body: { days }, shape: 'object' });
  return data.days;
}
