import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchSellerBookings } from '../api/sellerBookingsApi';
import { formatDateTime } from '../lib/dates';
import '../pages/SellerBookingPage.css';

export const RESPONSE_LABEL = { accepted: 'Aceptada', rejected: 'Cancelada' };

/** Estat de la resposta del venedor a la reserva, com a etiqueta. */
export function ResponseBadge({ response }) {
  const decision = response?.decision;
  return (
    <span className={`seller-booking__badge seller-booking__badge--${decision ?? 'pending'}`}>
      {decision ? RESPONSE_LABEL[decision] : 'Pendiente de revisar'}
    </span>
  );
}

/** Secció «Reservas» del panell del venedor (US-19): les reserves amb material seu i la seva resposta. */
export default function SellerBookings() {
  const [state, setState] = useState({ status: 'loading', bookings: [] });

  useEffect(() => {
    const controller = new AbortController();
    fetchSellerBookings({ signal: controller.signal })
      .then((bookings) => setState({ status: 'success', bookings }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error', bookings: [] });
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="seller-bookings" aria-labelledby="seller-bookings-title">
      <h2 id="seller-bookings-title" className="detail__subtitle">Reservas</h2>
      {state.status === 'loading' && <p className="form__hint">Cargando reservas…</p>}
      {state.status === 'error' && <p className="form__error" role="alert">No se pudieron cargar tus reservas.</p>}
      {state.status === 'success' && state.bookings.length === 0 && <p className="form__hint">Todavía no tienes reservas.</p>}
      {state.status === 'success' && state.bookings.length > 0 && (
        <ul className="seller-bookings__list">
          {state.bookings.map((booking) => (
            <li key={booking.id} className="seller-bookings__item">
              <Link to={`/vendedor/reservas/${booking.id}`}>Reserva {booking.bookingNumber}</Link>
              <span className="form__hint">{formatDateTime(booking.startsAt)}</span>
              <span>{booking.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</span>
              <ResponseBadge response={booking.response} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
