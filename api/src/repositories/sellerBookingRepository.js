/**
 * Reserves vistes pel venedor (US-19). Un venedor només veu les reserves confirmades (o ja
 * finalitzades) que tenen material seu, i només les seves línies. Hi respon una vegada: les accepta
 * quan té el material preparat o les cancel·la amb un motiu.
 */
import { conflictError, notFoundError } from '../errors.js';

const UNIQUE_VIOLATION = '23505';

// Línies del venedor $2 a la reserva `e`.
const ITEMS = `
  (SELECT coalesce(json_agg(json_build_object('name', p.name, 'quantity', ei.quantity, 'dailyPrice', ei.daily_price, 'currency', ei.currency)
                            ORDER BY p.name), '[]')
   FROM event_items ei JOIN products p ON p.id = ei.product_id
   WHERE ei.event_id = e.id AND p.seller_id = $2)`;

// Reserves confirmades o finalitzades amb material del venedor $2 (totes, o només la $1).
const BOOKINGS = `
  SELECT e.id, e.booking_number, e.status, e.starts_at, e.ends_at, e.confirmed_at,
         u.full_name AS customer_name,
         r.decision, r.reason, r.responded_at,
         (SELECT lower(d.time_window) FROM deliveries d WHERE d.event_id = e.id AND d.seller_id = $2 AND d.delivery_type = 'delivery') AS delivery_at,
         (SELECT lower(d.time_window) FROM deliveries d WHERE d.event_id = e.id AND d.seller_id = $2 AND d.delivery_type = 'pickup') AS pickup_at,
         ${ITEMS} AS items
  FROM events e
  JOIN users u ON u.id = e.customer_id
  LEFT JOIN seller_booking_responses r ON r.event_id = e.id AND r.seller_id = $2
  WHERE e.status IN ('confirmed', 'completed') AND ($1::uuid IS NULL OR e.id = $1)
    AND EXISTS (SELECT 1 FROM event_items ei JOIN products p ON p.id = ei.product_id WHERE ei.event_id = e.id AND p.seller_id = $2)`;

function toBooking(row) {
  return {
    id: row.id,
    bookingNumber: row.booking_number,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    confirmedAt: row.confirmed_at,
    customer: { fullName: row.customer_name },
    deliveryAt: row.delivery_at,
    pickupAt: row.pickup_at,
    items: row.items,
    response: row.decision ? { decision: row.decision, reason: row.reason, respondedAt: row.responded_at } : null,
  };
}

export function createSellerBookingRepository(pool) {
  return {
    /** Reserves del venedor, de la que comença abans a la que comença més tard. */
    async list(sellerId) {
      const { rows } = await pool.query(`${BOOKINGS} ORDER BY e.starts_at, e.id LIMIT 200`, [null, sellerId]);
      return rows.map(toBooking);
    },

    /** Una reserva del venedor, o null si no existeix o no té material seu. */
    async find(eventId, sellerId) {
      const { rows } = await pool.query(BOOKINGS, [eventId, sellerId]);
      return rows[0] ? toBooking(rows[0]) : null;
    },

    /**
     * Desa la resposta del venedor. 404 si la reserva no és seva; 409 si ja hi ha respost o si la
     * reserva ja no està confirmada. @returns la reserva amb la resposta
     */
    async respond(eventId, sellerId, userId, { decision, reason = null }) {
      const booking = await this.find(eventId, sellerId);
      if (!booking) throw notFoundError('Reserva no encontrada');
      if (booking.response) throw conflictError('Ya has respondido a esta reserva', { reason: 'ALREADY_RESPONDED' });
      if (booking.status !== 'confirmed') throw conflictError('Esta reserva ya no se puede modificar', { reason: 'NOT_CONFIRMED' });
      try {
        await pool.query(
          'INSERT INTO seller_booking_responses (event_id, seller_id, decision, reason, responded_by) VALUES ($1, $2, $3, $4, $5)',
          [eventId, sellerId, decision, reason, userId],
        );
      } catch (err) {
        // Dues respostes alhora (doble clic): la segona no entra.
        if (err.code === UNIQUE_VIOLATION) throw conflictError('Ya has respondido a esta reserva', { reason: 'ALREADY_RESPONDED' });
        throw err;
      }
      return this.find(eventId, sellerId);
    },

    /** Client de la reserva (per avisar-lo si un venedor la cancel·la). */
    async customerOf(eventId) {
      const { rows } = await pool.query('SELECT customer_id FROM events WHERE id = $1', [eventId]);
      return rows[0]?.customer_id ?? null;
    },
  };
}
