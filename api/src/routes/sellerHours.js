import { Router } from 'express';
import { forbiddenError, validationError } from '../errors.js';
import { requireActive, requireRole } from '../auth/middleware.js';

// Una setmana té 7 × 24 hores: no se'n poden bloquejar més.
const MAX_BLOCKED = 7 * 24;

/**
 * Valida la llista d'hores bloquejades del cos de la petició: [{ weekday: 1–7, hour: 0–23 }].
 * Treu les repetides i les ordena. @returns [{ weekday, hour }]
 */
export function parseBlockedHours(raw) {
  if (!Array.isArray(raw)) throw validationError('"blocked" debe ser una lista de horas', { field: 'blocked' });
  if (raw.length > MAX_BLOCKED) throw validationError(`Como máximo ${MAX_BLOCKED} horas`, { field: 'blocked' });
  const seen = new Map();
  for (const item of raw) {
    const weekday = item?.weekday;
    const hour = item?.hour;
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
      throw validationError('"weekday" debe ser un entero del 1 (lunes) al 7 (domingo)', { field: 'blocked' });
    }
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
      throw validationError('"hour" debe ser un entero de 0 a 23', { field: 'blocked' });
    }
    seen.set(`${weekday}-${hour}`, { weekday, hour });
  }
  return [...seen.values()].sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
}

/** /api/seller/hours: horari d'atenció del venedor de la sessió (US-17). */
export function sellerHoursRouter({ sellerHoursRepository }) {
  const router = Router();
  const onlySeller = [requireRole('seller'), requireActive];

  function sellerId(req) {
    if (!req.user.seller) throw forbiddenError('Tu cuenta no tiene una empresa asociada');
    return req.user.seller.id;
  }

  router.get('/hours', ...onlySeller, async (req, res) => {
    res.json({ data: { blocked: await sellerHoursRepository.blockedHours(sellerId(req)) } });
  });

  router.put('/hours', ...onlySeller, async (req, res) => {
    const id = sellerId(req);
    const blocked = parseBlockedHours(req.body?.blocked);
    res.json({ data: { blocked: await sellerHoursRepository.replaceBlockedHours(id, blocked) } });
  });

  return router;
}
