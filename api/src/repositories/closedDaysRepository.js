/**
 * Dies tancats del venedor (US-18): festius o vacances en què els seus productes no es poden
 * llogar. Els dies són dates de calendari ('AAAA-MM-DD') en hora de Madrid. La disponibilitat dels
 * productes (availabilityRepository) els té en compte.
 */

// Avui a Madrid, com a 'AAAA-MM-DD' (els dies passats no es poden canviar).
const TODAY = "(now() AT TIME ZONE 'Europe/Madrid')::date";

export function createClosedDaysRepository(pool) {
  return {
    /** Tots els dies tancats del venedor, del més antic al més nou: ['AAAA-MM-DD', …]. */
    async list(sellerId) {
      const { rows } = await pool.query(
        "SELECT to_char(day, 'YYYY-MM-DD') AS day FROM seller_closed_days WHERE seller_id = $1 ORDER BY day",
        [sellerId],
      );
      return rows.map((r) => r.day);
    },

    /**
     * Substitueix els dies tancats a partir d'avui per `days` (dates ja validades): els dies passats
     * no es toquen. Ho fa en una sola transacció. @returns tots els dies tancats del venedor
     */
    async replaceUpcoming(sellerId, days) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`DELETE FROM seller_closed_days WHERE seller_id = $1 AND day >= ${TODAY}`, [sellerId]);
        await client.query(
          `INSERT INTO seller_closed_days (seller_id, day)
           SELECT $1, d FROM unnest($2::date[]) AS d WHERE d >= ${TODAY}
           ON CONFLICT DO NOTHING`,
          [sellerId, days],
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
      return this.list(sellerId);
    },
  };
}
