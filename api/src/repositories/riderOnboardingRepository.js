/**
 * Alta de repartidors des del panell (US-24). El responsable d'operacions converteix un compte
 * verificat en repartidor (rol, vehicle) i en desa la fitxa (`rider_details`) en una sola
 * transacció. També llista tots els repartidors amb la seva fitxa, si en tenen.
 */
import { conflictError, notFoundError, validationError } from '../errors.js';

const UNIQUE_VIOLATION = '23505';

function toRider(row) {
  return {
    id: row.user_id,
    email: row.email,
    fullName: row.details_name ?? row.full_name,
    vehicle: { type: row.vehicle_type, name: row.vehicle_name },
    drivingLicense: row.driving_license,
    weeklyHours: row.weekly_hours,
    since: row.created_at,
  };
}

export function createRiderOnboardingRepository(pool) {
  return {
    /** Tots els repartidors, per ordre alfabètic, amb la seva fitxa si en tenen. */
    async list() {
      const { rows } = await pool.query(
        `SELECT r.user_id, u.email, u.full_name, rd.full_name AS details_name, r.vehicle_type, v.name AS vehicle_name,
                rd.driving_license, rd.weekly_hours, r.created_at
         FROM riders r
         JOIN users u         ON u.id = r.user_id
         JOIN vehicle_types v ON v.code = r.vehicle_type
         LEFT JOIN rider_details rd ON rd.user_id = r.user_id
         ORDER BY coalesce(rd.full_name, u.full_name), r.user_id
         LIMIT 500`,
      );
      return rows.map(toRider);
    },

    /**
     * Dona d'alta el compte `email` com a repartidor amb la seva fitxa. 404 si no hi ha cap compte
     * amb aquest correu; 400 si no està actiu o el vehicle no existeix; 409 si ja és repartidor o si
     * el DNI/NIE ja és d'un altre repartidor. @returns { id, fullName }
     */
    async create(details, adminId) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query('SELECT id, status FROM users WHERE email = $1 FOR UPDATE', [details.email]);
        const user = rows[0];
        if (!user) throw notFoundError('No hay ninguna cuenta con ese correo');
        if (user.status !== 'active') throw validationError('La cuenta tiene que estar verificada y activa', { field: 'email' });
        const vehicle = await client.query('SELECT 1 FROM vehicle_types WHERE code = $1', [details.vehicleType]);
        if (!vehicle.rows[0]) throw validationError('Vehículo no válido', { field: 'vehicleType' });
        await client.query("INSERT INTO user_roles (user_id, role) VALUES ($1, 'rider') ON CONFLICT DO NOTHING", [user.id]);
        try {
          await client.query('INSERT INTO riders (user_id, vehicle_type) VALUES ($1, $2)', [user.id, details.vehicleType]);
          await client.query(
            `INSERT INTO rider_details (user_id, full_name, national_id, driving_license, address, weekly_hours, comments, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [user.id, details.fullName, details.nationalId, details.drivingLicense, details.address, details.weeklyHours, details.comments, adminId],
          );
        } catch (err) {
          if (err.code === UNIQUE_VIOLATION && err.constraint === 'riders_pkey') throw conflictError('Esta cuenta ya es de un repartidor', { field: 'email' });
          if (err.code === UNIQUE_VIOLATION) throw conflictError('Ya hay un repartidor con ese DNI o NIE', { field: 'nationalId' });
          throw err;
        }
        await client.query('COMMIT');
        return { id: user.id, fullName: details.fullName };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
