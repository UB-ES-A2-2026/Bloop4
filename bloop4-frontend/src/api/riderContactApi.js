/** Client de /api/rider/services/:id/contact: telèfon del client d'un servei del rider (US-21). */
import { request } from './http';

/** @returns { serviceId, status, customer: { fullName }, phone } */
export async function fetchCustomerContact(serviceId, { signal } = {}) {
  const { data } = await request(`/rider/services/${encodeURIComponent(serviceId)}/contact`, { signal, shape: 'object' });
  return data;
}
