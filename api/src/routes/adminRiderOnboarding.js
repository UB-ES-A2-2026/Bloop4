import { Router } from 'express';
import { ApiError } from '../errors.js';
import { requireActive, requireRole } from '../auth/middleware.js';

export const DRIVING_LICENSES = ['AM', 'A1', 'A2', 'A', 'B', 'C1', 'C', 'D'];
const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const NATIONAL_ID = /^([0-9]{8}|[XYZ][0-9]{7})([A-Z])$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** DNI o NIE amb la lletra de control correcta (en majúscules i sense espais ni guions). */
export function isValidNationalId(raw) {
  const match = NATIONAL_ID.exec(raw);
  if (!match) return false;
  const digits = match[1].replace(/^[XYZ]/, (l) => String('XYZ'.indexOf(l)));
  return DNI_LETTERS[Number(digits) % 23] === match[2];
}

const text = (body, field) => (typeof body?.[field] === 'string' ? body[field].trim() : '');

/**
 * Valida la fitxa del repartidor. Si falta algun camp obligatori, 400 MISSING_FIELDS amb la llista
 * (`details.fields`); si algun no té el format correcte, 400 VALIDATION_ERROR amb el camp.
 */
export function parseRiderForm(body) {
  const form = {
    fullName: text(body, 'fullName'),
    email: text(body, 'email').toLowerCase(),
    nationalId: text(body, 'nationalId').toUpperCase().replace(/[\s-]/g, ''),
    drivingLicense: text(body, 'drivingLicense').toUpperCase(),
    address: text(body, 'address'),
    weeklyHours: typeof body?.weeklyHours === 'string' ? (body.weeklyHours.trim() ? Number(body.weeklyHours) : undefined) : body?.weeklyHours,
    vehicleType: text(body, 'vehicleType'),
    comments: text(body, 'comments') || null,
  };
  const required = ['fullName', 'email', 'nationalId', 'drivingLicense', 'address', 'vehicleType'];
  const missing = required.filter((field) => !form[field]);
  if (form.weeklyHours === undefined || form.weeklyHours === null) missing.push('weeklyHours');
  if (missing.length) throw new ApiError(400, 'MISSING_FIELDS', 'Falta información obligatoria', { fields: missing });

  const invalid = (field, message) => new ApiError(400, 'VALIDATION_ERROR', message, { field });
  if (form.fullName.length > 120) throw invalid('fullName', 'El nombre es demasiado largo (máximo 120 caracteres)');
  if (!EMAIL.test(form.email)) throw invalid('email', 'El correo no es válido');
  if (!isValidNationalId(form.nationalId)) throw invalid('nationalId', 'El DNI o NIE no es válido');
  if (!DRIVING_LICENSES.includes(form.drivingLicense)) throw invalid('drivingLicense', 'Tipo de carnet de conducir no válido');
  if (form.address.length > 200) throw invalid('address', 'La dirección es demasiado larga (máximo 200 caracteres)');
  if (!Number.isInteger(form.weeklyHours) || form.weeklyHours < 1 || form.weeklyHours > 60) {
    throw invalid('weeklyHours', 'La jornada estimada debe ser de 1 a 60 horas semanales');
  }
  if (form.comments && form.comments.length > 1000) throw invalid('comments', 'Los comentarios tienen como máximo 1000 caracteres');
  return form;
}

/** GET /api/admin/riders (llistat) i POST /api/admin/riders/onboarding (alta amb fitxa), US-24. */
export function adminRiderOnboardingRouter({ riderOnboardingRepository }) {
  const router = Router();
  const onlyAdmin = [requireRole('admin'), requireActive];

  router.get('/riders', ...onlyAdmin, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ data: await riderOnboardingRepository.list() });
  });

  router.post('/riders/onboarding', ...onlyAdmin, async (req, res) => {
    const form = parseRiderForm(req.body);
    res.status(201).json({ data: await riderOnboardingRepository.create(form, req.user.id) });
  });

  return router;
}
