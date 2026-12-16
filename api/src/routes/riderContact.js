import { Router } from 'express';
import { conflictError, notFoundError } from '../errors.js';
import { parseServiceId } from './riderAccess.js';

// Estats del servei en què el rider pot contactar el client.
export const CONTACT_STATUSES = ['assigned', 'in_transit'];

/**
 * GET /api/rider/services/:id/contact (US-21): el telèfon del client per trucar-lo o enviar-li un
 * missatge durant el servei. Abans d'aquesta ruta, `requireRider` (fonaments) ja ha comprovat el rol
 * i ha deixat `req.rider`. Només el rider del servei, i només si està assignat o en curs.
 */
export function riderContactRouter({ riderContactRepository }) {
  const router = Router();

  router.get('/services/:id/contact', async (req, res) => {
    const contact = await riderContactRepository.forRider(parseServiceId(req.params.id), req.rider.userId);
    if (!contact) throw notFoundError('Servicio no encontrado');
    if (!CONTACT_STATUSES.includes(contact.status)) {
      throw conflictError('Solo puedes contactar con el cliente de un servicio asignado o en curso', { reason: 'NOT_ACTIVE', status: contact.status });
    }
    res.set('Cache-Control', 'no-store');
    res.json({ data: contact });
  });

  return router;
}
