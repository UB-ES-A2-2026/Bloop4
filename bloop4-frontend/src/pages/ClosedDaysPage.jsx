import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { fetchClosedDays, saveClosedDays } from '../api/closedDaysApi';
import { addMonths, formatMonth, monthGrid, monthOf } from '../lib/dates';
import './ClosedDaysPage.css';

const WEEKDAY_HEADERS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const pad = (n) => String(n).padStart(2, '0');

/** Avui com a 'AAAA-MM-DD' (hora local del navegador). */
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "24/12/2030". */
export const formatDay = (day) => day.split('-').reverse().join('/');

/** Text del missatge verd amb els dies (d'avui en endavant) en què no es podrà reservar. */
export function closedMessage(days) {
  if (!days.length) return 'No tienes ningún día cerrado: tus productos se pueden reservar cualquier día.';
  const list = days.map(formatDay).join(', ');
  return days.length === 1 ? `Este día no se podrá reservar tu producto: ${list}.` : `Estos ${days.length} días no se podrá reservar tu producto: ${list}.`;
}

/**
 * Pàgina /vendedor/vacaciones (US-18): calendari del mes amb els dies tancats en vermell. El venedor
 * es mou per mesos i anys, marca o desmarca dies (d'avui en endavant) i desa amb el botó blau de baix
 * a la dreta. Aquells dies els seus productes no es poden reservar.
 */
export default function ClosedDaysPage({ now = new Date() }) {
  const today = localToday(now);
  const [month, setMonth] = useState(monthOf(now));
  const [state, setState] = useState({ status: 'loading', error: null });
  const [saved, setSaved] = useState(new Set());
  const [selected, setSelected] = useState(new Set());
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchClosedDays({ signal: controller.signal })
      .then((days) => {
        setSaved(new Set(days));
        setSelected(new Set(days));
        setState({ status: 'success', error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', error });
      });
    return () => controller.abort();
  }, [attempt]);

  const grid = useMemo(() => monthGrid(month), [month]);
  const changed = selected.size !== saved.size || [...selected].some((d) => !saved.has(d));

  function toggle(day) {
    setResult(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    try {
      const upcoming = [...selected].filter((d) => d >= today).sort();
      const days = await saveClosedDays(upcoming);
      const newOnes = days.filter((d) => d >= today && !saved.has(d));
      setSaved(new Set(days));
      setSelected(new Set(days));
      setResult({ ok: true, upcoming: days.filter((d) => d >= today), newOnes });
    } catch (error) {
      setResult({ ok: false, message: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="detail-page" aria-labelledby="closed-title">
      <Link className="detail__back" to="/vendedor">← Mi panel</Link>
      <div className="eyebrow">Panel del vendedor</div>
      <h1 id="closed-title" className="detail__title">Vacaciones y festivos</h1>
      <p className="auth-page__text">Marca los días en los que no trabajas: tus productos no se podrán reservar esos días.</p>

      {state.status === 'loading' && <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando los días cerrados" />}
      {state.status === 'error' && (
        <StatusPanel role="alert" title="No se pudieron cargar tus días cerrados" text={state.error?.message} actionLabel="Reintentar" onAction={() => setAttempt((n) => n + 1)} />
      )}
      {state.status === 'success' && (
        <>
          <div className="closed__nav">
            <button type="button" className="link-button" onClick={() => setMonth(addMonths(month, -12))} aria-label="Año anterior">«</button>
            <button type="button" className="link-button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior">‹</button>
            <h2 className="closed__month" aria-live="polite">{formatMonth(month)}</h2>
            <button type="button" className="link-button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente">›</button>
            <button type="button" className="link-button" onClick={() => setMonth(addMonths(month, 12))} aria-label="Año siguiente">»</button>
          </div>
          <div className="closed__grid" role="grid" aria-label={`Días de ${formatMonth(month)}`}>
            <div role="row" className="closed__week">
              {WEEKDAY_HEADERS.map((name) => (
                <span key={name} role="columnheader" className="closed__weekday">{name}</span>
              ))}
            </div>
            <div role="row" className="closed__days">
              {grid.map((day, i) =>
                day ? (
                  <span key={day} role="gridcell">
                    <button
                      type="button"
                      className={`closed__day${selected.has(day) ? ' closed__day--closed' : ''}`}
                      aria-pressed={selected.has(day)}
                      aria-label={`${Number(day.slice(8))} · ${formatDay(day)}${selected.has(day) ? ', cerrado' : ''}`}
                      disabled={day < today}
                      onClick={() => toggle(day)}
                    >
                      {Number(day.slice(8))}
                    </button>
                  </span>
                ) : (
                  <span key={`blank-${i}`} role="gridcell" aria-hidden="true" />
                ),
              )}
            </div>
          </div>

          {result?.ok && (
            <div className="booking__notice booking__notice--ok" role="status">
              <p>
                <strong>¡Horario de asistencia modificado!</strong>{' '}
                {closedMessage(result.upcoming)}
              </p>
            </div>
          )}
          {result && !result.ok && (
            <p className="form__error" role="alert">
              {result.message}
            </p>
          )}
          {(changed || result) && (
            <div className="closed__actions">
              <button type="button" className="btn-primary closed__accept" onClick={save} disabled={saving || !changed}>
                {saving ? 'Guardando…' : 'Aceptar'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
