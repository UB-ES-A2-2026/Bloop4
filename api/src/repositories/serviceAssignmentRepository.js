/**
 * Assignació i reassignació de serveis pel responsable d'operacions (US-22). Un servei (fila de
 * `deliveries`) d'una reserva confirmada que encara no ha començat es pot assignar a qualsevol rider
 * lliure amb un vehicle prou gran; si ja tenia rider, se li treu. Cada canvi queda a
 * `service_assignments`.
 */
import { conflictError, notFoundError } from '../errors.js';

const EXCLUSION_VIOLATION = '23P01';
// Estats en què el servei encara es pot assignar o reassignar.
export const ASSIGNABLE = ['pending', 'assigned'];

const SERVICES = `
  SELECT d.id, d.delivery_type, d.status, lower(d.time_window) AS starts_at, upper(d.time_window) AS ends_at,
         d.vehicle_type, v.name AS vehicle_name, e.booking_number, s.legal_name AS seller_legal_name,
         a.postal_code, a.city, d.rider_id, ru.full_name AS rider_name
  FROM deliveries d
  JOIN events e        ON e.id = d.event_id
  JOIN sellers s       ON s.id = d.seller_id
  JOIN addresses a     ON a.id = e.address_id
  JOIN vehicle_types v ON v.code = d.vehicle_type
  LEFT JOIN users ru   ON ru.id = d.rider_id
  WHERE e.status = 'confirmed' AND d.status IN ('pending', 'assigned', 'in_transit') AND upper(d.time_window) > now()`;

// El vehicle del rider `r` pot fer el servei `d` (mateix criteri que l'acceptació de US-14).
const FITS = `
  EXISTS (SELECT 1 FROM vehicle_types rv, vehicle_types sv
          WHERE rv.code = r.vehicle_type AND sv.code = d.vehicle_type
            AND (rv.max_weight_kg IS NULL OR (sv.max_weight_kg IS NOT NULL AND rv.max_weight_kg >= sv.max_weight_kg))
            AND (rv.max_volume_m3 IS NULL OR (sv.max_volume_m3 IS NOT NULL AND rv.max_volume_m3 >= sv.max_volume_m3)))`;

// El rider `r` té un altre servei actiu que se solapa amb `d`.
const BUSY = `
  EXISTS (SELECT 1 FROM deliveries o
          WHERE o.rider_id = r.user_id AND o.id <> d.id AND o.status <> 'cancelled' AND o.time_window && d.time_window)`;

function toService(row) {
  return {
    id: row.id,
    type: row.delivery_type,
    status: row.status,
    timeWindow: { startsAt: row.starts_at, endsAt: row.ends_at },
    bookingNumber: row.booking_number,
    seller: { legalName: row.seller_legal_name },
    zone: { postalCode: row.postal_code, city: row.city },
    vehicle: { type: row.vehicle_type, name: row.vehicle_name },
    rider: row.rider_id ? { id: row.rider_id, fullName: row.rider_name } : null,
  };
}

export function createServiceAssignmentRepository(pool) {
  return {
    /** Serveis de reserves confirmades que encara no s'han acabat, per ordre d'hora; els sense rider, marcats. */
    async listServices() {
      const { rows } = await pool.query(`${SERVICES} ORDER BY lower(d.time_window), d.delivery_type, s.legal_name, d.id LIMIT 300`);
      return rows.map(toService);
    },

    /** Un servei (de qualsevol estat) amb el seu rider, o null. */
    async findService(serviceId) {
      const { rows } = await pool.query(
        `SELECT d.id, d.delivery_type, d.status, lower(d.time_window) AS starts_at, upper(d.time_window) AS ends_at,
                d.vehicle_type, v.name AS vehicle_name, e.booking_number, s.legal_name AS seller_legal_name,
                a.postal_code, a.city, d.rider_id, ru.full_name AS rider_name
         FROM deliveries d
         JOIN events e ON e.id = d.event_id JOIN sellers s ON s.id = d.seller_id JOIN addresses a ON a.id = e.address_id
         JOIN vehicle_types v ON v.code = d.vehicle_type LEFT JOIN users ru ON ru.id = d.rider_id
         WHERE d.id = $1`,
        [serviceId],
      );
      return rows[0] ? toService(rows[0]) : null;
    },

    /**
     * Tots els riders actius per al servei: si estan lliures a aquella hora (`free`), si el seu
     * vehicle hi arriba (`fitsVehicle`) i si ja el tenen (`current`). Primer els lliures. null si el
     * servei no existeix.
     */
    async ridersFor(serviceId) {
      if (!(await this.findService(serviceId))) return null;
      const { rows } = await pool.query(
        `SELECT r.user_id, u.full_name, r.vehicle_type, v.name AS vehicle_name,
                ${FITS} AS fits, ${BUSY} AS busy, d.rider_id = r.user_id AS current
         FROM riders r
         JOIN users u          ON u.id = r.user_id AND u.status = 'active'
         JOIN vehicle_types v  ON v.code = r.vehicle_type
         CROSS JOIN deliveries d
         WHERE d.id = $1
         ORDER BY (${BUSY}) , u.full_name, r.user_id`,
        [serviceId],
      );
      return rows.map((r) => ({
        id: r.user_id,
        fullName: r.full_name,
        vehicle: { type: r.vehicle_type, name: r.vehicle_name },
        free: !r.busy,
        fitsVehicle: r.fits,
        current: Boolean(r.current),
      }));
    },

    /**
     * Assigna el servei al rider (o el reassigna, si ja en tenia un altre) i ho registra.
     * 404 si el servei o el rider no existeixen; 409 si el servei ja no es pot assignar
     * (`NOT_ASSIGNABLE`), si el vehicle no hi arriba (`VEHICLE_TOO_SMALL`) o si el rider té un altre
     * servei a la mateixa hora (`SCHEDULE_CONFLICT`). @returns { service, previousRiderId }
     */
    async assign(serviceId, riderId, adminId) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          `SELECT d.status, d.rider_id, e.status AS booking_status, lower(d.time_window) <= now() AS started
           FROM deliveries d JOIN events e ON e.id = d.event_id WHERE d.id = $1 FOR UPDATE OF d`,
          [serviceId],
        );
        const service = rows[0];
        if (!service) throw notFoundError('Servicio no encontrado');
        if (!ASSIGNABLE.includes(service.status) || service.booking_status !== 'confirmed' || service.started) {
          throw conflictError('Este servicio ya no se puede asignar', { reason: 'NOT_ASSIGNABLE', status: service.status });
        }
        const rider = await client.query(
          `SELECT ${FITS} AS fits FROM riders r JOIN users u ON u.id = r.user_id AND u.status = 'active', deliveries d
           WHERE r.user_id = $1 AND d.id = $2`,
          [riderId, serviceId],
        );
        if (!rider.rows[0]) throw notFoundError('Repartidor no encontrado');
        if (!rider.rows[0].fits) throw conflictError('El vehículo del repartidor no tiene capacidad suficiente', { reason: 'VEHICLE_TOO_SMALL' });

        if (service.rider_id !== riderId) {
          try {
            await client.query(
              "UPDATE deliveries SET rider_id = $2, status = 'assigned', assigned_at = now() WHERE id = $1",
              [serviceId, riderId],
            );
          } catch (err) {
            if (err.code === EXCLUSION_VIOLATION) throw conflictError('El repartidor ya tiene otro servicio a esa hora', { reason: 'SCHEDULE_CONFLICT' });
            throw err;
          }
          await client.query(
            'INSERT INTO service_assignments (delivery_id, rider_id, previous_rider_id, assigned_by) VALUES ($1, $2, $3, $4)',
            [serviceId, riderId, service.rider_id, adminId],
          );
        }
        await client.query('COMMIT');
        return { service: await this.findService(serviceId), previousRiderId: service.rider_id };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
