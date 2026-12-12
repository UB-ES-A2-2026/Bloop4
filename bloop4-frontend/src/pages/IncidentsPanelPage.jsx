import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { fetchIncidentPanel, resolveIncident } from '../api/incidentPanelApi';
import { formatDateTime } from '../lib/dates';
import './AdminPage.css';
import './IncidentsPanelPage.css';

export const URGENCY = {
  high: { label: 'Alta', className: 'admin__badge--danger' },
  medium: { label: 'Media', className: 'admin__badge--warning' },
  low: { label: 'Baja', className: 'admin__badge--muted' },
};
const KIND_LABEL = { damaged: 'Material dañado', missing: 'Falta material', customer_absent: 'Cliente ausente', other: 'Otro motivo' };
const TYPE_LABEL = { delivery: 'Entrega', pickup: 'Recogida' };
const shortId = (id) => String(id).slice(0, 8);

/**
 * Pàgina /admin/incidencias (US-23): taula de les incidències obertes ordenades per urgència. Cada
 * incidència té el seu botó «Resolver»; en resoldre-la, surt un avís verd centrat a baix amb la
 * incidència desbloquejada (si era l'última de la reserva, s'allibera la fiança del client).
 */
export default function IncidentsPanelPage() {
  const [state, setState] = useState({ status: 'loading', incidents: [], error: null });
  const [resolving, setResolving] = useState(null);
  const [callout, setCallout] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    const controller = new AbortController();
    fetchIncidentPanel({ signal: controller.signal })
      .then((incidents) => setState({ status: 'success', incidents, error: null }))
      .catch((err) => {
        if (!controller.signal.aborted) setState({ status: 'error', incidents: [], error: err });
      });
    return () => controller.abort();
  }, []);
  useEffect(load, [load]);

  async function resolve(incident) {
    setResolving(incident.id);
    setError(null);
    setCallout(null);
    try {
      await resolveIncident(incident.id);
      setState((s) => ({ ...s, incidents: s.incidents.filter((i) => i.id !== incident.id) }));
      setCallout(`Incidencia id: ${shortId(incident.id)} desbloqueada`);
    } catch (err) {
      setError(err.message);
    } finally {
      setResolving(null);
    }
  }

  return (
    <section className="detail-page" aria-labelledby="incidents-title">
      <Link className="detail__back" to="/admin">← Panel de administración</Link>
      <div className="eyebrow">Responsable de operaciones</div>
      <h1 id="incidents-title" className="detail__title">Incidencias</h1>

      {state.status === 'loading' && <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando las incidencias" />}
      {state.status === 'error' && (
        <StatusPanel role="alert" title="No se pudieron cargar las incidencias" text={state.error?.message} actionLabel="Reintentar" onAction={load} />
      )}
      {state.status === 'success' && state.incidents.length === 0 && (
        <StatusPanel title="No hay incidencias abiertas" text="Todas las fianzas están desbloqueadas." />
      )}
      {state.status === 'success' && state.incidents.length > 0 && (
        <table className="admin__table">
          <caption className="visually-hidden">Incidencias abiertas, de la más urgente a la menos</caption>
          <thead>
            <tr>
              <th scope="col">Urgencia</th>
              <th scope="col">ID</th>
              <th scope="col">Reserva</th>
              <th scope="col">Servicio</th>
              <th scope="col">Motivo</th>
              <th scope="col">Abierta</th>
              <th scope="col">
                <span className="visually-hidden">Acción</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {state.incidents.map((incident) => (
              <tr key={incident.id}>
                <td>
                  <span className={`admin__badge ${URGENCY[incident.urgency].className}`}>{URGENCY[incident.urgency].label}</span>
                </td>
                <td className="admin__id">{shortId(incident.id)}</td>
                <td>{incident.bookingNumber}</td>
                <td>
                  {TYPE_LABEL[incident.type]} · {incident.seller.legalName}
                </td>
                <td>
                  <strong>{KIND_LABEL[incident.kind]}</strong>
                  <span className="incidents__description">{incident.description}</span>
                </td>
                <td>{formatDateTime(incident.createdAt)}</td>
                <td>
                  <button
                    type="button"
                    className="btn-primary"
                    aria-label={`Resolver la incidencia ${shortId(incident.id)}`}
                    disabled={resolving !== null}
                    onClick={() => resolve(incident)}
                  >
                    {resolving === incident.id ? 'Resolviendo…' : 'Resolver'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && (
        <p className="form__error" role="alert">
          {error}
        </p>
      )}
      {callout && (
        <div className="incidents__callout" role="status">
          {callout}
        </div>
      )}
    </section>
  );
}
