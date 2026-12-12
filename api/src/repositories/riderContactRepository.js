/**
 * Contacte del client per al rider (US-21). El telèfon és una dada personal: només el veu el rider
 * que té el servei assignat (la ruta comprova, a més, que estigui assignat o en curs).
 */

export function createRiderContactRepository(pool) {
  return {
    /**
     * Contacte del client d'un servei del rider: { serviceId, status, customer: { fullName }, phone }.
     * null si el servei no existeix o no és del rider.
     */
    async forRider(serviceId, riderId) {
      const { rows } = await pool.query(
        `SELECT d.id, d.status, u.full_name, a.contact_phone
         FROM deliveries d
         JOIN events e    ON e.id = d.event_id
         JOIN users u     ON u.id = e.customer_id
         JOIN addresses a ON a.id = e.address_id
         WHERE d.id = $1 AND d.rider_id = $2`,
        [serviceId, riderId],
      );
      const row = rows[0];
      if (!row) return null;
      return { serviceId: row.id, status: row.status, customer: { fullName: row.full_name }, phone: row.contact_phone };
    },
  };
}
