/**
 * Panell d'incidències del responsable d'operacions (US-23): les incidències obertes, de la més
 * urgent a la menys (columna `urgency` de la 024) i, dins del mateix nivell, de la més antiga a la
 * més nova. Resoldre-les (i alliberar la fiança) ho fa la ruta d'incidències de US-11.
 */

export const URGENCY_LABEL = { 3: 'high', 2: 'medium', 1: 'low' };

export function createIncidentPanelRepository(pool) {
  return {
    /** Incidències obertes per ordre d'urgència. */
    async openByUrgency() {
      const { rows } = await pool.query(
        `SELECT i.id, i.delivery_id, i.kind, i.description, i.created_at, i.urgency,
                e.booking_number, d.delivery_type, lower(d.time_window) AS service_starts_at, s.legal_name
         FROM incidents i
         JOIN deliveries d ON d.id = i.delivery_id
         JOIN events e     ON e.id = d.event_id
         JOIN sellers s    ON s.id = d.seller_id
         WHERE i.status = 'open'
         ORDER BY i.urgency DESC, i.created_at, i.id
         LIMIT 200`,
      );
      return rows.map((r) => ({
        id: r.id,
        serviceId: r.delivery_id,
        kind: r.kind,
        description: r.description,
        createdAt: r.created_at,
        urgency: URGENCY_LABEL[r.urgency],
        bookingNumber: r.booking_number,
        type: r.delivery_type,
        serviceStartsAt: r.service_starts_at,
        seller: { legalName: r.legal_name },
      }));
    },
  };
}
