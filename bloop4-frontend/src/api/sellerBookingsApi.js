/** Client de /api/seller/bookings: reserves amb material del venedor i la seva resposta (US-19). */
import { request } from './http';

export async function fetchSellerBookings({ signal } = {}) {
  const { data } = await request('/seller/bookings', { signal });
  return data;
}

export async function fetchSellerBooking(id, { signal } = {}) {
  const { data } = await request(`/seller/bookings/${encodeURIComponent(id)}`, { signal, shape: 'object' });
  return data;
}

/** El venedor ja té el material preparat. */
export async function acceptSellerBooking(id) {
  const { data } = await request(`/seller/bookings/${encodeURIComponent(id)}/accept`, { method: 'POST', shape: 'object' });
  return data;
}

/** El venedor cancel·la la seva part de la reserva; el client rep el motiu. */
export async function rejectSellerBooking(id, reason) {
  const { data } = await request(`/seller/bookings/${encodeURIComponent(id)}/reject`, { method: 'POST', body: { reason }, shape: 'object' });
  return data;
}
