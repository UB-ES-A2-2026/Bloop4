/** Client de /api/sellers/:id: perfil públic d'una empresa arrendadora (US-20). */
import { request } from './http';

export async function fetchSellerProfile(id, { signal } = {}) {
  const { data } = await request(`/sellers/${encodeURIComponent(id)}`, { signal, shape: 'object' });
  return data;
}
