/** Client del panell d'incidències del responsable d'operacions (US-23). */
import { request } from './http';

// Nota que queda a la incidència quan es resol des del panell (l'API en demana una).
export const PANEL_RESOLUTION_NOTE = 'Resuelta desde el panel de incidencias';

/** Incidències obertes, de la més urgent a la menys. */
export async function fetchIncidentPanel({ signal } = {}) {
  const { data } = await request('/admin/incident-panel', { signal });
  return data;
}

/** Resol la incidència (POST /api/admin/incidents/:id/resolve, US-11): si era l'última, s'allibera la fiança. */
export async function resolveIncident(id, note = PANEL_RESOLUTION_NOTE) {
  const { data } = await request(`/admin/incidents/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: { note }, shape: 'object' });
  return data;
}
