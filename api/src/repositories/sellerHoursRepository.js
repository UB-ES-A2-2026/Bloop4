/**
 * Horari d'atenció del venedor (US-17): les hores de la setmana en què no pot fer lliuraments ni
 * recollides. `weekday` és el dia ISO (dilluns = 1 … diumenge = 7) i `hour`, l'hora en punt de Madrid.
 * La consulta de franges (deliveryRepository) les té en compte.
 */

export function createSellerHoursRepository(pool) {
  return {
    /** Hores bloquejades del venedor, per dia i hora: [{ weekday, hour }]. */
    async blockedHours(sellerId) {
      const { rows } = await pool.query(
        'SELECT weekday, hour FROM seller_blocked_hours WHERE seller_id = $1 ORDER BY weekday, hour',
        [sellerId],
      );
      return rows.map((r) => ({ weekday: r.weekday, hour: r.hour }));
    },

    /**
     * Substitueix totes les hores bloquejades del venedor per `blocked` (ja validades i sense
     * repetides), en una sola transacció. @returns les hores bloquejades que queden
     */
    async replaceBlockedHours(sellerId, blocked) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM seller_blocked_hours WHERE seller_id = $1', [sellerId]);
        if (blocked.length) {
          await client.query(
            `INSERT INTO seller_blocked_hours (seller_id, weekday, hour)
             SELECT $1, w, h FROM unnest($2::smallint[], $3::smallint[]) AS t (w, h)`,
            [sellerId, blocked.map((b) => b.weekday), blocked.map((b) => b.hour)],
          );
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
      return this.blockedHours(sellerId);
    },
  };
}
