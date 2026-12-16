import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminServices, shortId } from '../api/adminServicesApi';
import { formatDateTime } from '../lib/dates';

const TYPE_LABEL = { delivery: 'Entrega', pickup: 'Recogida' };

/**
 * Secció «Servicios» del panell d'administració (US-22): els serveis actuals amb el seu repartidor.
 * Els que no en tenen surten en taronja amb el botó verd «Asignar»; els assignats es poden reassignar.
 */
export function ServicesSection() {
  const [state, setState] = useState({ status: 'loading', services: [], error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminServices({ signal: controller.signal })
      .then((services) => setState({ status: 'success', services, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', services: [], error });
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="admin__section" aria-labelledby="admin-services-title">
      <h2 id="admin-services-title" className="detail__subtitle">Servicios</h2>
      {state.status === 'loading' && <p className="form__hint">Cargando servicios…</p>}
      {state.status === 'error' && (
        <p className="form__error" role="alert">
          No se pudieron cargar los servicios: {state.error?.message}
        </p>
      )}
      {state.status === 'success' && state.services.length === 0 && <p className="form__hint">No hay servicios pendientes.</p>}
      {state.status === 'success' && state.services.length > 0 && (
        <table className="admin__table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Reserva</th>
              <th scope="col">Servicio</th>
              <th scope="col">Franja</th>
              <th scope="col">Vendedor</th>
              <th scope="col">Repartidor</th>
            </tr>
          </thead>
          <tbody>
            {state.services.map((service) => (
              <tr key={service.id} className={service.rider ? '' : 'admin__row--warning'}>
                <td className="admin__id">{shortId(service.id)}</td>
                <td>{service.bookingNumber}</td>
                <td>
                  {TYPE_LABEL[service.type]} · {service.zone.postalCode}
                </td>
                <td>{formatDateTime(service.timeWindow.startsAt)}</td>
                <td>{service.seller.legalName}</td>
                <td>
                  {service.rider ? (
                    <>
                      <span className="admin__badge admin__badge--ok">{service.rider.fullName}</span>{' '}
                      {service.status === 'assigned' && (
                        <Link className="link-button" to={`/admin/servicios/${service.id}/asignar`} aria-label={`Reasignar el servicio ${shortId(service.id)}`}>
                          Reasignar
                        </Link>
                      )}
                    </>
                  ) : (
                    <div className="admin__assign">
                      <Link className="btn-primary admin__go" to={`/admin/servicios/${service.id}/asignar`} aria-label={`Asignar el servicio ${shortId(service.id)}`}>
                        Asignar
                      </Link>
                      <span className="admin__badge admin__badge--warning">Sin asignar</span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export const adminSection = { order: 10, Component: ServicesSection };
