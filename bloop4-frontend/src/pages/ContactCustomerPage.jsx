import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { fetchCustomerContact } from '../api/riderContactApi';
import './ContactCustomerPage.css';

/** "+34600111222" → "+34 600 111 222" (només per mostrar-lo). */
export function formatPhone(phone) {
  const match = /^(\+\d{2})?(\d{3})(\d{3})(\d{3,})$/.exec(phone);
  return match ? [match[1], match[2], match[3], match[4]].filter(Boolean).join(' ') : phone;
}

/**
 * Pàgina /repartidor/servicios/:id/contactar (US-21): el rider tria entre enviar un missatge al
 * client o trucar-lo. La trucada l'obre el telèfon del dispositiu (enllaç tel:); quan el rider torna a
 * l'aplicació després de trucar, se'l porta a la pestanya del seu perfil (/repartidor).
 */
export default function ContactCustomerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', contact: null, error: null });
  const calling = useRef(false);

  const load = useCallback(() => {
    const controller = new AbortController();
    fetchCustomerContact(id, { signal: controller.signal })
      .then((contact) => setState({ status: 'success', contact, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', contact: null, error });
      });
    return () => controller.abort();
  }, [id]);
  useEffect(load, [load]);

  // Quan la trucada acaba, el navegador torna a mostrar la pàgina: llavors, al perfil del rider.
  useEffect(() => {
    function backFromCall() {
      if (calling.current && document.visibilityState === 'visible') {
        calling.current = false;
        navigate('/repartidor');
      }
    }
    document.addEventListener('visibilitychange', backFromCall);
    window.addEventListener('focus', backFromCall);
    return () => {
      document.removeEventListener('visibilitychange', backFromCall);
      window.removeEventListener('focus', backFromCall);
    };
  }, [navigate]);

  if (state.status === 'loading') return <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando el contacto" />;
  if (state.status === 'error') {
    return (
      <StatusPanel
        role="alert"
        title="No se puede contactar con el cliente"
        text={state.error?.message}
        actionLabel="Volver a mis servicios"
        onAction={() => navigate('/repartidor')}
      />
    );
  }

  const { contact } = state;
  return (
    <section className="detail-page" aria-labelledby="contact-title">
      <Link className="detail__back" to={`/repartidor/servicios/${id}`}>← Volver al servicio</Link>
      <div className="eyebrow">Contactar con el cliente</div>
      <h1 id="contact-title" className="detail__title">{contact.customer.fullName}</h1>
      {contact.phone ? (
        <>
          <p className="auth-page__text">
            Teléfono: <strong>{formatPhone(contact.phone)}</strong>
          </p>
          <div className="rider-contact__options">
            <a className="btn-outline rider-contact__option" href={`sms:${contact.phone}`}>
              Enviar mensaje
            </a>
            <a
              className="btn-primary rider-contact__option"
              href={`tel:${contact.phone}`}
              onClick={() => {
                calling.current = true;
              }}
            >
              Llamar
            </a>
          </div>
        </>
      ) : (
        <StatusPanel title="El cliente no ha dejado ningún teléfono" text="Si no puedes completar el servicio, registra una incidencia desde el detalle del servicio." />
      )}
    </section>
  );
}
