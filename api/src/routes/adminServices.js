import { Router } from 'express';
import { notFoundError, validationError } from '../errors.js';
import { requireActive, requireRole } from '../auth/middleware.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPE = { delivery: 'entrega', pickup: 'recogida' };

function uuid(raw, field) {
  if (typeof raw !== 'string' || !UUID.test(raw)) throw validationError(`"${field}" debe ser un UUID válido`, { field });
  return raw.toLowerCase();
}

/**
 * Serveis i riders per al responsable d'operacions (US-22), sota /api/admin:
 * GET /services, GET /services/:id/riders i PUT /services/:id/rider { riderId }.
 * El rider nou rep un avís dins de l'aplicació (si hi ha `notificationRepository`).
 */
export function adminServicesRouter({ serviceAssignmentRepository, notificationRepository, logger = console }) {
  const router = Router();
  const onlyAdmin = [requireRole('admin'), requireActive];

  router.get('/services', ...onlyAdmin, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ data: await serviceAssignmentRepository.listServices() });
  });

  router.get('/services/:id/riders', ...onlyAdmin, async (req, res) => {
    const id = uuid(req.params.id, 'id');
    const service = await serviceAssignmentRepository.findService(id);
    if (!service) throw notFoundError('Servicio no encontrado');
    res.json({ data: { service, riders: await serviceAssignmentRepository.ridersFor(id) } });
  });

  router.put('/services/:id/rider', ...onlyAdmin, async (req, res) => {
    const id = uuid(req.params.id, 'id');
    const riderId = uuid(req.body?.riderId, 'riderId');
    const { service, previousRiderId } = await serviceAssignmentRepository.assign(id, riderId, req.user.id);
    if (notificationRepository && previousRiderId !== riderId) {
      try {
        await notificationRepository.create(riderId, {
          kind: 'service_assigned',
          title: `Te han asignado la ${TYPE[service.type]} de la reserva ${service.bookingNumber}`,
          link: `/repartidor/servicios/${id}`,
        });
      } catch (err) {
        logger.error({ err }, 'No se pudo avisar al repartidor de la asignación');
      }
    }
    res.json({ data: service });
  });

  return router;
}
