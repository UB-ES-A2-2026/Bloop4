import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { ResponseBadge } from '../components/SellerBookings';
import { acceptSellerBooking, fetchSellerBooking } from '../api/sellerBookingsApi';
import { formatDateTime } from '../lib/dates';
import { formatPrice } from '../lib/format';
import './SellerBookingPage.css';

/**
 * Pàgina /vendedor/reservas/:id (US-19): la reserva nova amb el material del venedor. Abaix a
 * l'esquerra, «Cancelar» (porta a explicar el motiu); abaix a la dreta, «Aceptar» quan el material
 * ja està preparat (torna al panell del venedor, on surt la reserva).
 */
export default function SellerBookingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', booking: null, error: null });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    const controller = new AbortController();
    fetchSellerBooking(id, { signal: controller.signal })
      .then((booking) => setState({ status: 'success', booking, error: null }))
      .catch((err) => {
        if (!controller.signal.aborted) setState({ status: err.status === 404 ? 'notFound' : 'error', booking: null, error: err });
      });
    return () => controller.abort();
  }, [id]);
  useEffect(load, [load]);

  async function accept() {
    setSending(true);
    setError(null);
    try {
      await acceptSellerBooking(id);
      navigate('/vendedor');
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  if (state.status === 'loading') return <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando la reserva" />;
  if (state.status === 'notFound') {
    return <StatusPanel title="Reserva no encontrada" text="No hay ninguna reserva con material tuyo con este número." />;
  }
  if (state.status === 'error') {
    return <StatusPanel role="alert" title="No se pudo cargar la reserva" text={state.error?.message} actionLabel="Reintentar" onAction={load} />;
  }

  const { booking } = state;
  const pending = !booking.response && booking.status === 'confirmed';
  return (
    <section className="detail-page" aria-labelledby="seller-booking-title">
      <Link className="detail__back" to="/vendedor">← Mi panel</Link>
      <div className="eyebrow">Nueva reserva</div>
      <h1 id="seller-booking-title" className="detail__title">Reserva {booking.bookingNumber}</h1>
      <ResponseBadge response={booking.response} />

      <dl className="payment__receipt">
        <div>
          <dt>Evento</dt>
          <dd>
            {formatDateTime(booking.startsAt)} – {formatDateTime(booking.endsAt)}
          </dd>
        </div>
        <div>
          <dt>Cliente</dt>
          <dd>{booking.customer.fullName}</dd>
        </div>
        {booking.deliveryAt && (
          <div>
            <dt>Entrega</dt>
            <dd>{formatDateTime(booking.deliveryAt)}</dd>
          </div>
        )}
        {booking.pickupAt && (
          <div>
            <dt>Recogida</dt>
            <dd>{formatDateTime(booking.pickupAt)}</dd>
          </div>
        )}
      </dl>

      <h2 className="detail__subtitle">Productos reservados</h2>
      <ul className="cart__lines">
        {booking.items.map((item) => (
          <li key={item.name} className="booking__line">
            <span>
              {item.quantity} × {item.name}
            </span>
            <strong>{formatPrice(item.dailyPrice, item.currency)}/día</strong>
          </li>
        ))}
      </ul>

      {booking.response?.decision === 'rejected' && (
        <p className="auth-page__text">
          <strong>Motivo de la cancelación:</strong> {booking.response.reason}
        </p>
      )}
      {error && (
        <p className="form__error" role="alert">
          {error}
        </p>
      )}
      {pending && (
        <div className="seller-booking__actions">
          <Link className="seller-booking__cancel" to={`/vendedor/reservas/${booking.id}/cancelar`}>
            Cancelar
          </Link>
          <button type="button" className="btn-primary seller-booking__accept" onClick={accept} disabled={sending}>
            {sending ? 'Aceptando…' : 'Aceptar'}
          </button>
        </div>
      )}
    </section>
  );
}
