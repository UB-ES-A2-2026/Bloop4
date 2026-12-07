import { Router } from 'express';
import { forbiddenError, notFoundError, validationError } from '../errors.js';
import { requireActive, requireRole } from '../auth/middleware.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function bookingId(raw) {
  if (typeof raw !== 'string' || !UUID.test(raw)) throw validationError('"id" debe ser un UUID válido', { field: 'id' });
  return raw.toLowerCase();
}

/** "3 × Altavoz, 1 × Micrófono": el material d'un venedor en una línia. */
export function itemsSummary(items) {
  return items.map((i) => `${i.quantity} × ${i.name}`).join(', ');
}

/**
 * Gestor del fet `bookingConfirmed` (US-19): cada venedor amb compte rep un avís dins de l'aplicació
 * amb el número de la reserva i el seu material, que porta a la pàgina de la reserva. Un avís que
 * falla no desfà la confirmació.
 */
export function notifySellersInApp({ sellerBookingRepository, notificationRepository, logger = console }) {
  return async function onBookingConfirmed({ booking, sellers }) {
    for (const seller of sellers) {
      if (!seller.userId) continue;
      try {
        const own = await sellerBookingRepository.find(booking.id, seller.id);
        await notificationRepository.create(seller.userId, {
          kind: 'new_booking',
          title: `Nueva reserva ${booking.bookingNumber}`,
          body: own?.items.length ? `Material reservado: ${itemsSummary(own.items)}`.slice(0, 1000) : null,
          link: `/vendedor/reservas/${booking.id}`,
        });
      } catch (err) {
        logger.error({ err }, `No se pudo crear el aviso de la reserva para ${seller.legalName}`);
      }
    }
  };
}

/** /api/seller/bookings: les reserves amb material del venedor de la sessió i la seva resposta (US-19). */
export function sellerBookingsRouter({ sellerBookingRepository, notificationRepository, logger = console }) {
  const router = Router();
  const onlySeller = [requireRole('seller'), requireActive];

  function seller(req) {
    if (!req.user.seller) throw forbiddenError('Tu cuenta no tiene una empresa asociada');
    return req.user.seller;
  }

  router.get('/bookings', ...onlySeller, async (req, res) => {
    res.json({ data: await sellerBookingRepository.list(seller(req).id) });
  });

  router.get('/bookings/:id', ...onlySeller, async (req, res) => {
    const booking = await sellerBookingRepository.find(bookingId(req.params.id), seller(req).id);
    if (!booking) throw notFoundError('Reserva no encontrada');
    res.json({ data: booking });
  });

  // El venedor ja té el material preparat.
  router.post('/bookings/:id/accept', ...onlySeller, async (req, res) => {
    const booking = await sellerBookingRepository.respond(bookingId(req.params.id), seller(req).id, req.user.id, { decision: 'accepted' });
    res.json({ data: booking });
  });

  // El venedor no pot atendre la reserva: n'explica el motiu, que rep el client.
  router.post('/bookings/:id/reject', ...onlySeller, async (req, res) => {
    const id = bookingId(req.params.id);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 5 || reason.length > 1000) {
      throw validationError('Explica por qué cancelas la reserva (entre 5 y 1000 caracteres)', { field: 'reason' });
    }
    const own = seller(req);
    const booking = await sellerBookingRepository.respond(id, own.id, req.user.id, { decision: 'rejected', reason });
    if (notificationRepository) {
      try {
        const customerId = await sellerBookingRepository.customerOf(id);
        await notificationRepository.create(customerId, {
          kind: 'booking_rejected',
          title: `${own.legalName ?? 'Un vendedor'} ha cancelado su parte de la reserva ${booking.bookingNumber}`,
          body: reason,
          link: `/reservas/${id}`,
        });
      } catch (err) {
        logger.error({ err }, 'No se pudo avisar al cliente de la cancelación');
      }
    }
    res.json({ data: booking });
  });

  return router;
}
