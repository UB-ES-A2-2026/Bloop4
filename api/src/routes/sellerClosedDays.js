import { Router } from 'express';
import { forbiddenError, validationError } from '../errors.js';
import { requireActive, requireRole } from '../auth/middleware.js';
import { isCalendarDate } from '../dates.js';

// Com a molt dos anys de dies tancats d'una vegada.
export const MAX_CLOSED_DAYS = 731;
const madridDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * Valida els dies tancats del cos de la petició: dates 'AAAA-MM-DD' que existeixen, d'avui en
 * endavant (hora de Madrid). Treu les repetides i les ordena.
 */
export function parseClosedDays(raw, now) {
  if (!Array.isArray(raw)) throw validationError('"days" debe ser una lista de fechas AAAA-MM-DD', { field: 'days' });
  if (raw.length > MAX_CLOSED_DAYS) throw validationError(`Como máximo ${MAX_CLOSED_DAYS} días`, { field: 'days' });
  const today = madridDate.format(now);
  const days = new Set();
  for (const day of raw) {
    if (!isCalendarDate(day)) throw validationError('Cada día debe ser una fecha AAAA-MM-DD válida', { field: 'days' });
    if (day < today) throw validationError('No se pueden cerrar días pasados', { field: 'days', day });
    days.add(day);
  }
  return [...days].sort();
}

/** /api/seller/closed-days: dies tancats del venedor de la sessió (US-18). `now` s'injecta per als tests. */
export function sellerClosedDaysRouter({ closedDaysRepository }, { now = () => new Date() } = {}) {
  const router = Router();
  const onlySeller = [requireRole('seller'), requireActive];

  function sellerId(req) {
    if (!req.user.seller) throw forbiddenError('Tu cuenta no tiene una empresa asociada');
    return req.user.seller.id;
  }

  router.get('/closed-days', ...onlySeller, async (req, res) => {
    res.json({ data: { days: await closedDaysRepository.list(sellerId(req)) } });
  });

  // Substitueix els dies tancats d'avui en endavant (els passats es queden com estaven).
  router.put('/closed-days', ...onlySeller, async (req, res) => {
    const id = sellerId(req);
    const days = parseClosedDays(req.body?.days, now());
    res.json({ data: { days: await closedDaysRepository.replaceUpcoming(id, days) } });
  });

  return router;
}
