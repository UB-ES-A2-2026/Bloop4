import { Router } from 'express';
import { notFoundError, validationError } from '../errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/sellers/:id: perfil públic d'una empresa arrendadora amb la seva valoració mitjana (US-20). */
export function sellerProfilesRouter({ sellerProfileRepository }) {
  const router = Router();

  router.get('/sellers/:id', async (req, res) => {
    if (!UUID.test(req.params.id)) throw validationError('"id" debe ser un UUID válido', { field: 'id' });
    const profile = await sellerProfileRepository.find(req.params.id.toLowerCase());
    if (!profile) throw notFoundError('Empresa no encontrada');
    res.json({ data: profile });
  });

  return router;
}
