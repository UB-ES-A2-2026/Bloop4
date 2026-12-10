/** Horari d'atenció del venedor (US-17): dies, hores del calendari i el resum dels canvis. */

// Dilluns = 1 … diumenge = 7 (ISO 8601), com a l'API.
export const WEEKDAYS = [
  { weekday: 1, name: 'lunes', short: 'Lun' },
  { weekday: 2, name: 'martes', short: 'Mar' },
  { weekday: 3, name: 'miércoles', short: 'Mié' },
  { weekday: 4, name: 'jueves', short: 'Jue' },
  { weekday: 5, name: 'viernes', short: 'Vie' },
  { weekday: 6, name: 'sábado', short: 'Sáb' },
  { weekday: 7, name: 'domingo', short: 'Dom' },
];

// Franges d'una hora del calendari: les entregues i recollides són de 08:00 a 22:00.
export const HOURS = Array.from({ length: 14 }, (_, i) => 8 + i);

export const hourLabel = (hour) => `${String(hour).padStart(2, '0')}:00`;
export const slotKey = (weekday, hour) => `${weekday}-${hour}`;

/** Conjunt de claus "dia-hora" → llista ordenada [{ weekday, hour }]. */
export function toBlockedList(keys) {
  return [...keys]
    .map((key) => key.split('-').map(Number))
    .map(([weekday, hour]) => ({ weekday, hour }))
    .sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
}

/**
 * Resum de les hores bloquejades agrupades per dia, amb les hores seguides juntes:
 * "10:00–12:00 el lunes; 09:00–10:00 y 15:00–16:00 el sábado".
 */
export function blockedSummary(blocked) {
  const parts = [];
  for (const { weekday, name } of WEEKDAYS) {
    const hours = blocked.filter((b) => b.weekday === weekday).map((b) => b.hour).sort((a, b) => a - b);
    if (!hours.length) continue;
    const ranges = [];
    for (const hour of hours) {
      const last = ranges.at(-1);
      if (last && last[1] === hour) last[1] = hour + 1;
      else ranges.push([hour, hour + 1]);
    }
    const labels = ranges.map(([from, to]) => `${hourLabel(from)}–${hourLabel(to % 24)}`);
    const joined = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}` : labels[0];
    parts.push(`${joined} el ${name}`);
  }
  return parts.join('; ');
}
