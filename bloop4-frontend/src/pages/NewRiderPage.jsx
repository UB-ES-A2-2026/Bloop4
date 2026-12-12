import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createRider } from '../api/riderOnboardingApi';
import './AdminPage.css';

export const DRIVING_LICENSES = ['AM', 'A1', 'A2', 'A', 'B', 'C1', 'C', 'D'];
export const VEHICLES = [
  { value: 'cargo_bike', label: 'Bicicleta de carga' },
  { value: 'car', label: 'Coche' },
  { value: 'van', label: 'Furgoneta' },
  { value: 'truck', label: 'Camión' },
];
export const REQUIRED = ['fullName', 'email', 'nationalId', 'drivingLicense', 'address', 'weeklyHours', 'vehicleType'];
export const MISSING_MESSAGE = 'Falta información obligatoria';

const EMPTY = { fullName: '', email: '', nationalId: '', drivingLicense: '', address: '', weeklyHours: '', vehicleType: '', comments: '' };

/** Camps obligatoris que estan buits. */
export const missingFields = (form) => REQUIRED.filter((field) => !String(form[field]).trim());

/**
 * Pàgina /admin/repartidores/nuevo (US-24): qüestionari amb la informació bàsica del repartidor i el
 * botó «Añadir» a sota. Si falta alguna dada obligatòria, missatge en vermell i es queda al
 * qüestionari; si no, el dona d'alta i torna al panell amb el missatge en verd.
 */
export default function NewRiderPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [missing, setMissing] = useState([]);
  const [sending, setSending] = useState(false);

  const change = (event) => setForm((f) => ({ ...f, [event.target.name]: event.target.value }));
  const invalid = (field) => missing.includes(field) || undefined;

  async function submit(event) {
    event.preventDefault();
    const empty = missingFields(form);
    setMissing(empty);
    if (empty.length) {
      setError(MISSING_MESSAGE);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const rider = await createRider({ ...form, weeklyHours: Number(form.weeklyHours) });
      navigate('/admin', { state: { flash: `¡Nuevo repartidor "${rider.fullName}", "${rider.id}" añadido!` } });
    } catch (err) {
      setMissing(err.code === 'MISSING_FIELDS' ? err.details?.fields ?? [] : []);
      setError(err.message);
      setSending(false);
    }
  }

  return (
    <section className="detail-page" aria-labelledby="new-rider-title">
      <Link className="detail__back" to="/admin">← Panel de administración</Link>
      <div className="eyebrow">Responsable de operaciones</div>
      <h1 id="new-rider-title" className="detail__title">Añadir repartidor</h1>
      <form className="form" onSubmit={submit} noValidate>
        <label className="form__field">
          <span className="form__label">Nombre completo *</span>
          <input className="form__input" name="fullName" autoComplete="off" maxLength={120} value={form.fullName} onChange={change} aria-invalid={invalid('fullName')} />
        </label>
        <label className="form__field">
          <span className="form__label">Correo de su cuenta *</span>
          <input
            className="form__input"
            name="email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={change}
            aria-invalid={invalid('email')}
            aria-describedby="new-rider-email-hint"
          />
        </label>
        <p id="new-rider-email-hint" className="form__hint">
          La cuenta ya tiene que estar registrada y verificada.
        </p>
        <div className="form__row">
          <label className="form__field">
            <span className="form__label">DNI o NIE *</span>
            <input className="form__input" name="nationalId" autoComplete="off" maxLength={12} value={form.nationalId} onChange={change} aria-invalid={invalid('nationalId')} />
          </label>
          <label className="form__field">
            <span className="form__label">Carnet de conducir *</span>
            <select className="form__input" name="drivingLicense" value={form.drivingLicense} onChange={change} aria-invalid={invalid('drivingLicense')}>
              <option value="">Elige…</option>
              {DRIVING_LICENSES.map((license) => (
                <option key={license} value={license}>
                  {license}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="form__field">
          <span className="form__label">Dirección actual *</span>
          <input className="form__input" name="address" autoComplete="off" maxLength={200} value={form.address} onChange={change} aria-invalid={invalid('address')} />
        </label>
        <div className="form__row">
          <label className="form__field">
            <span className="form__label">Jornada estimada (horas/semana) *</span>
            <input className="form__input" name="weeklyHours" type="number" min="1" max="60" value={form.weeklyHours} onChange={change} aria-invalid={invalid('weeklyHours')} />
          </label>
          <label className="form__field">
            <span className="form__label">Vehículo *</span>
            <select className="form__input" name="vehicleType" value={form.vehicleType} onChange={change} aria-invalid={invalid('vehicleType')}>
              <option value="">Elige…</option>
              {VEHICLES.map((vehicle) => (
                <option key={vehicle.value} value={vehicle.value}>
                  {vehicle.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="form__field">
          <span className="form__label">Comentarios adicionales (opcional)</span>
          <textarea className="form__input" name="comments" rows="3" maxLength={1000} value={form.comments} onChange={change} />
        </label>
        {error && (
          <p className="form__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={sending}>
          {sending ? 'Añadiendo…' : 'Añadir'}
        </button>
      </form>
    </section>
  );
}
