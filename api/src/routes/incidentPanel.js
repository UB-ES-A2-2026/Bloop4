import { Router } from 'express';
import { requireActive, requireRole } from '../auth/middleware.js';

/**
 * GET /api/admin/incident-panel (US-23): incidències obertes ordenades per urgència per al panell del
 * responsable d'operacions. Per resoldre'n una i desbloquejar la fiança, el panell fa servir
 * POST /api/admin/incidents/:id/resolve (US-11).
 */
export function incidentPanelRouter({ incidentPanelRepository }) {
  const router = Router();

  router.get('/incident-panel', requireRole('admin'), requireActive, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ data: await incidentPanelRepository.openByUrgency() });
  });

  return router;
}
