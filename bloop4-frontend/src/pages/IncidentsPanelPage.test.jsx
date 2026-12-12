import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminPage from './AdminPage';
import IncidentsPanelPage from './IncidentsPanelPage';
import { adminSection } from '../admin/IncidentsTab';
import { PANEL_RESOLUTION_NOTE, fetchIncidentPanel, resolveIncident } from '../api/incidentPanelApi';
import { ApiRequestError } from '../api/http';

vi.mock('../api/incidentPanelApi', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchIncidentPanel: vi.fn(),
  resolveIncident: vi.fn(),
}));

const incident = (id, urgency, kind) => ({
  id,
  serviceId: 's1',
  kind,
  description: `Descripció ${id}`,
  createdAt: '2030-06-15T10:00:00.000Z',
  urgency,
  bookingNumber: 'B4-2030-000001',
  type: 'delivery',
  serviceStartsAt: '2030-06-15T06:00:00.000Z',
  seller: { legalName: 'Sonido Levante S.L.' },
});
const INCIDENTS = [
  incident('11111111-aaaa', 'high', 'damaged'),
  incident('22222222-bbbb', 'medium', 'customer_absent'),
  incident('33333333-cccc', 'low', 'other'),
];

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin" element={<AdminPage sections={[adminSection]} />} />
        <Route path="/admin/incidencias" element={<IncidentsPanelPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fetchIncidentPanel.mockReset().mockResolvedValue(INCIDENTS);
  resolveIncident.mockReset().mockResolvedValue({ resolved: true });
});

describe('US-23 · panell d\'incidències', () => {
  it('criteris 1-2: la pestanya d\'incidències (a dalt a la dreta) porta a la taula ordenada per urgència', async () => {
    renderAt('/admin');
    const tabs = screen.getByRole('navigation', { name: 'Secciones del panel' });
    fireEvent.click(within(tabs).getByRole('link', { name: 'Incidencias' }));
    expect(await screen.findByRole('heading', { name: 'Incidencias' })).toBeTruthy();
    const rows = (await screen.findAllByRole('row')).slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['Alta', 'Media', 'Baja']);
    expect(within(rows[0]).getByText('Material dañado')).toBeTruthy();
  });

  it('criteris 3-4: cada incidència té el seu «Resolver» i en resoldre-la surt l\'avís verd centrat a baix', async () => {
    renderAt('/admin/incidencias');
    const buttons = await screen.findAllByRole('button', { name: /^Resolver la incidencia/ });
    expect(buttons).toHaveLength(3);
    fireEvent.click(buttons[1]);
    const callout = await screen.findByRole('status');
    expect(callout.textContent).toBe('Incidencia id: 22222222 desbloqueada');
    expect(callout.className).toBe('incidents__callout');
    expect(resolveIncident).toHaveBeenCalledWith('22222222-bbbb');
    expect(screen.getAllByRole('button', { name: /^Resolver la incidencia/ })).toHaveLength(2);
  });

  it('sense incidències obertes ho diu; un error en resoldre es mostra', async () => {
    resolveIncident.mockRejectedValueOnce(new ApiRequestError('Esta incidencia ya está resuelta', { status: 409 }));
    renderAt('/admin/incidencias');
    fireEvent.click((await screen.findAllByRole('button', { name: /^Resolver la incidencia/ }))[0]);
    expect((await screen.findByRole('alert')).textContent).toBe('Esta incidencia ya está resuelta');
  });

  it('estats buit i d\'error', async () => {
    fetchIncidentPanel.mockResolvedValueOnce([]);
    const { unmount } = renderAt('/admin/incidencias');
    expect(await screen.findByText('No hay incidencias abiertas')).toBeTruthy();
    unmount();
    fetchIncidentPanel.mockRejectedValueOnce(new ApiRequestError('Sin conexión'));
    renderAt('/admin/incidencias');
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByRole('button', { name: /^Resolver la incidencia/ })).toHaveLength(3);
  });

  it('la nota de resolució del panell', () => {
    expect(PANEL_RESOLUTION_NOTE.length).toBeGreaterThanOrEqual(3);
  });
});
