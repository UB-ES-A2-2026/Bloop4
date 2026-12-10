import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { rejectSellerBooking } from '../api/sellerBookingsApi';
import './SellerBookingPage.css';

export const MIN_REASON = 5;

/**
 * Pàgina /vendedor/reservas/:id/cancelar (US-19): el venedor explica per què cancel·la la reserva
 * i, amb l'únic botó «Continuar» (abaix al mig), torna a la pàgina principal.
 */
export default function SellerBookingRejectPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (reason.trim().length < MIN_REASON) {
      setError(`Explica el motivo (al menos ${MIN_REASON} caracteres).`);
      return;
    }
    setSending(true);
    setError(null);
    try {
      await rejectSellerBooking(id, reason.trim());
      navigate('/');
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  return (
    <section className="detail-page" aria-labelledby="reject-title">
      <Link className="detail__back" to={`/vendedor/reservas/${id}`}>← Volver a la reserva</Link>
      <h1 id="reject-title" className="detail__title">Cancelar la reserva</h1>
      <form className="form" onSubmit={submit} noValidate>
        <label className="form__field">
          <span className="form__label">¿Por qué cancelas la reserva de tu producto?</span>
          <textarea className="form__input" name="reason" rows="5" maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <p className="form__hint">El cliente recibirá este motivo.</p>
        {error && (
          <p className="form__error" role="alert">
            {error}
          </p>
        )}
        <div className="seller-booking__continue">
          <button type="submit" className="btn-primary" disabled={sending}>
            {sending ? 'Enviando…' : 'Continuar'}
          </button>
        </div>
      </form>
    </section>
  );
}
