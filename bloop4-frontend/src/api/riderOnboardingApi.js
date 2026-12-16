/** Client de l'alta de repartidors des del panell (US-24). */
import { request } from './http';

export async function fetchRiders({ signal } = {}) {
  const { data } = await request('/admin/riders', { signal });
  return data;
}

/** Dona d'alta el repartidor amb la seva fitxa. @returns { id, fullName } */
export async function createRider(form) {
  const { data } = await request('/admin/riders/onboarding', { method: 'POST', body: form, shape: 'object' });
  return data;
}
