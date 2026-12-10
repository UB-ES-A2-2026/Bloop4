import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { fetchBlockedHours, saveBlockedHours } from '../api/sellerHoursApi';
import { HOURS, WEEKDAYS, blockedSummary, hourLabel, slotKey, toBlockedList } from '../lib/sellerHours';
import './SellerHoursPage.css';

/**
 * Pàgina /vendedor/horario (US-17): calendari setmanal de dilluns a diumenge amb franges d'una hora.
 * El venedor marca en vermell les hores en què no pot atendre entregues ni recollides i desa els
 * canvis amb el botó de baix a la dreta.
 */
export default function SellerHoursPage() {
  const [state, setState] = useState({ status: 'loading', error: null });
  const [selected, setSelected] = useState(new Set());
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchBlockedHours({ signal: controller.signal })
      .then((blocked) => {
        setSelected(new Set(blocked.map((b) => slotKey(b.weekday, b.hour))));
        setState({ status: 'success', error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', error });
      });
    return () => controller.abort();
  }, [attempt]);

  function toggle(key) {
    setResult(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    try {
      const blocked = await saveBlockedHours(toBlockedList(selected));
      setSelected(new Set(blocked.map((b) => slotKey(b.weekday, b.hour))));
      setResult({ ok: true, blocked });
    } catch (error) {
      setResult({ ok: false, message: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="detail-page" aria-labelledby="hours-title">
      <Link className="detail__back" to="/vendedor">← Mi panel</Link>
      <div className="eyebrow">Panel del vendedor</div>
      <h1 id="hours-title" className="detail__title">Horario de atención</h1>
      <p className="auth-page__text">
        Marca en rojo las horas en las que no puedes atender entregas ni recogidas. Tus clientes no podrán elegir esas franjas.
      </p>

      {state.status === 'loading' && <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando el horario" />}
      {state.status === 'error' && (
        <StatusPanel role="alert" title="No se pudo cargar tu horario" text={state.error?.message} actionLabel="Reintentar" onAction={() => setAttempt((n) => n + 1)} />
      )}
      {state.status === 'success' && (
        <>
          <div className="hours__scroll">
            <table className="hours__grid">
              <caption className="visually-hidden">Horario semanal: pulsa una hora para bloquearla o desbloquearla</caption>
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  {WEEKDAYS.map((day) => (
                    <th key={day.weekday} scope="col">
                      <abbr title={day.name}>{day.short}</abbr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((hour) => (
                  <tr key={hour}>
                    <th scope="row">{hourLabel(hour)}</th>
                    {WEEKDAYS.map((day) => {
                      const key = slotKey(day.weekday, hour);
                      const blocked = selected.has(key);
                      return (
                        <td key={key}>
                          <button
                            type="button"
                            className={`hours__slot${blocked ? ' hours__slot--blocked' : ''}`}
                            aria-pressed={blocked}
                            aria-label={`${day.name} ${hourLabel(hour)}–${hourLabel(hour + 1)}${blocked ? ', bloqueada' : ''}`}
                            onClick={() => toggle(key)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result?.ok && (
            <div className="booking__notice booking__notice--ok" role="status">
              <p>
                <strong>¡Horario de atención modificado!</strong>{' '}
                {result.blocked.length
                  ? `Estas horas no se podrán asignar: ${blockedSummary(result.blocked)}.`
                  : 'Atiendes en todas las franjas: los clientes pueden elegir cualquier hora.'}
              </p>
            </div>
          )}
          {result && !result.ok && (
            <p className="form__error" role="alert">
              {result.message}
            </p>
          )}
          <div className="hours__actions">
            <button type="button" className="btn-primary hours__accept" onClick={save} disabled={saving}>
              {saving ? 'Guardando…' : 'Aceptar cambios'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
