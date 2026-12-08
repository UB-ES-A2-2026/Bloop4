import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { assignServiceRider, fetchServiceRiders, shortId } from '../api/adminServicesApi';
import { formatDateTime } from '../lib/dates';
import './AdminPage.css';

const TYPE_LABEL = { delivery: 'Entrega', pickup: 'Recogida' };

function RiderRows({ riders, selected, onSelect }) {
  return riders.map((rider) => {
    const blocked = !rider.free || !rider.fitsVehicle;
    const isSelected = selected === rider.id;
    let note = null;
    if (rider.current) note = 'Asignado ahora';
    else if (!rider.free) note = 'Tiene otro servicio a esa hora';
    else if (!rider.fitsVehicle) note = 'Su vehículo es pequeño';
    return (
      <tr key={rider.id} className={isSelected ? 'admin__row--selected' : ''}>
        <td className="admin__id">{shortId(rider.id)}</td>
        <td>{rider.fullName}</td>
        <td>{rider.vehicle.name}</td>
        <td>{note && <span className="form__hint">{note}</span>}</td>
        <td>
          <button
            type="button"
            className="btn-primary admin__go"
            aria-pressed={isSelected}
            aria-label={`Asignar a ${rider.fullName}`}
            disabled={blocked || rider.current}
            onClick={() => onSelect(rider.id)}
          >
            {isSelected ? 'Seleccionado' : 'Asignar'}
          </button>
        </td>
      </tr>
    );
  });
}

function RidersTable({ title, riders, selected, onSelect }) {
  return (
    <>
      <h2 className="detail__subtitle">{title}</h2>
      {riders.length === 0 ? (
        <p className="form__hint">Ninguno.</p>
      ) : (
        <table className="admin__table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Repartidor</th>
              <th scope="col">Vehículo</th>
              <th scope="col">Estado</th>
              <th scope="col">
                <span className="visually-hidden">Acción</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <RiderRows riders={riders} selected={selected} onSelect={onSelect} />
          </tbody>
        </table>
      )}
    </>
  );
}

/**
 * Pàgina /admin/servicios/:id/asignar (US-22): repartidors lliures i no lliures per al servei, cadascun
 * amb el seu botó per assignar-li. El triat es marca en verd i surt el botó blau «Aceptar» (abaix a la
 * dreta), que desa l'assignació i torna al panell amb el missatge de confirmació.
 */
export default function AssignServicePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [selected, setSelected] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    const controller = new AbortController();
    fetchServiceRiders(id, { signal: controller.signal })
      .then((data) => setState({ status: 'success', data, error: null }))
      .catch((err) => {
        if (!controller.signal.aborted) setState({ status: 'error', data: null, error: err });
      });
    return () => controller.abort();
  }, [id]);
  useEffect(load, [load]);

  async function accept() {
    setSending(true);
    setError(null);
    try {
      await assignServiceRider(id, selected);
      navigate('/admin', { state: { flash: `Servicio id: ${shortId(id)} asignado al repartidor id: ${shortId(selected)}` } });
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  if (state.status === 'loading') return <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando los repartidores" />;
  if (state.status === 'error') {
    return <StatusPanel role="alert" title="No se pudieron cargar los repartidores" text={state.error?.message} actionLabel="Reintentar" onAction={load} />;
  }

  const { service, riders } = state.data;
  return (
    <section className="detail-page" aria-labelledby="assign-title">
      <Link className="detail__back" to="/admin">← Panel de administración</Link>
      <div className="eyebrow">Servicio {shortId(service.id)} · Reserva {service.bookingNumber}</div>
      <h1 id="assign-title" className="detail__title">
        Asignar la {TYPE_LABEL[service.type].toLowerCase()} del {formatDateTime(service.timeWindow.startsAt)}
      </h1>
      <p className="auth-page__text">
        {service.seller.legalName} · {service.zone.postalCode} {service.zone.city} · {service.vehicle.name}
      </p>

      <RidersTable title="Repartidores libres" riders={riders.filter((r) => r.free)} selected={selected} onSelect={setSelected} />
      <RidersTable title="Repartidores no libres" riders={riders.filter((r) => !r.free)} selected={selected} onSelect={setSelected} />

      {error && (
        <p className="form__error" role="alert">
          {error}
        </p>
      )}
      {selected && (
        <div className="admin__actions">
          <button type="button" className="btn-primary admin__accept" onClick={accept} disabled={sending}>
            {sending ? 'Asignando…' : 'Aceptar'}
          </button>
        </div>
      )}
    </section>
  );
}
