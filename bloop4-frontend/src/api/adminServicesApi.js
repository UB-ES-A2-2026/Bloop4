/** Client de /api/admin/services: assignació de serveis als repartidors (US-22). */
import { request } from './http';

export async function fetchAdminServices({ signal } = {}) {
  const { data } = await request('/admin/services', { signal });
  return data;
}

/** @returns { service, riders: [{ id, fullName, vehicle, free, fitsVehicle, current }] } */
export async function fetchServiceRiders(serviceId, { signal } = {}) {
  const { data } = await request(`/admin/services/${encodeURIComponent(serviceId)}/riders`, { signal, shape: 'object' });
  return data;
}

export async function assignServiceRider(serviceId, riderId) {
  const { data } = await request(`/admin/services/${encodeURIComponent(serviceId)}/rider`, { method: 'PUT', body: { riderId }, shape: 'object' });
  return data;
}

/** Els 8 primers caràcters d'un id, per mostrar-lo a les taules i als missatges. */
export const shortId = (id) => String(id).slice(0, 8);
