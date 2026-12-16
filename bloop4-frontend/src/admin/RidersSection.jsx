import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchRiders } from '../api/riderOnboardingApi';

/**
 * Secció «Repartidores» del panell d'administració (US-24): va sota la taula de serveis i llista tots
 * els repartidors registrats, amb el botó «Añadir repartidor» a sota.
 */
export function RidersSection() {
  const [state, setState] = useState({ status: 'loading', riders: [], error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchRiders({ signal: controller.signal })
      .then((riders) => setState({ status: 'success', riders, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', riders: [], error });
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="admin__section" aria-labelledby="admin-riders-title">
      <h2 id="admin-riders-title" className="detail__subtitle">Repartidores</h2>
      {state.status === 'loading' && <p className="form__hint">Cargando repartidores…</p>}
      {state.status === 'error' && (
        <p className="form__error" role="alert">
          No se pudieron cargar los repartidores: {state.error?.message}
        </p>
      )}
      {state.status === 'success' && state.riders.length === 0 && <p className="form__hint">Todavía no hay repartidores.</p>}
      {state.status === 'success' && state.riders.length > 0 && (
        <table className="admin__table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Nombre</th>
              <th scope="col">Correo</th>
              <th scope="col">Vehículo</th>
              <th scope="col">Carnet</th>
              <th scope="col">Jornada</th>
            </tr>
          </thead>
          <tbody>
            {state.riders.map((rider) => (
              <tr key={rider.id}>
                <td className="admin__id">{String(rider.id).slice(0, 8)}</td>
                <td>{rider.fullName}</td>
                <td>{rider.email}</td>
                <td>{rider.vehicle.name}</td>
                <td>{rider.drivingLicense ?? '—'}</td>
                <td>{rider.weeklyHours ? `${rider.weeklyHours} h/semana` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="admin__actions admin__actions--start">
        <Link className="btn-primary" to="/admin/repartidores/nuevo">
          Añadir repartidor
        </Link>
      </div>
    </section>
  );
}

export const adminSection = { order: 20, Component: RidersSection };
