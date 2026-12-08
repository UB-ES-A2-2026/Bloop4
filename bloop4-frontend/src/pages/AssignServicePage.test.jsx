import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminPage from './AdminPage';
import AssignServicePage from './AssignServicePage';
import { ServicesSection, adminSection } from '../admin/ServicesSection';
import { assignServiceRider, fetchAdminServices, fetchServiceRiders, shortId } from '../api/adminServicesApi';
import { ApiRequestError } from '../api/http';

vi.mock('../api/adminServicesApi', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchAdminServices: vi.fn(),
  fetchServiceRiders: vi.fn(),
  assignServiceRider: vi.fn(),
}));

const SERVICE = 'd2000000-0000-4000-8000-000000000004';
const service = (rider = null, status = rider ? 'assigned' : 'pending') => ({
  id: SERVICE,
  type: 'pickup',
  status,
  timeWindow: { startsAt: '2030-06-17T08:00:00.000Z', endsAt: '2030-06-17T10:00:00.000Z' },
  bookingNumber: 'B4-2030-000001',
  seller: { legalName: 'Mobiliario Eventos Turia S.L.' },
  zone: { postalCode: '46001', city: 'Valencia' },
  vehicle: { type: 'van', name: 'Furgoneta' },
  rider,
});
const RIDERS = [
  { id: 'b0000000-0000-4000-8000-000000000004', fullName: 'Pau Rider', vehicle: { name: 'Furgoneta' }, free: true, fitsVehicle: true, current: false },
  { id: 'b0000000-0000-4000-8000-000000000006', fullName: 'Marta Rider', vehicle: { name: 'Bicicleta de carga' }, free: true, fitsVehicle: false, current: false },
  { id: 'b0000000-0000-4000-8000-000000000007', fullName: 'Rider Ocupado', vehicle: { name: 'Furgoneta' }, free: false, fitsVehicle: true, current: false },
];

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin" element={<AdminPage sections={[adminSection]} />} />
        <Route path="/admin/servicios/:id/asignar" element={<AssignServicePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fetchAdminServices.mockReset().mockResolvedValue([service(), service({ id: 'r', fullName: 'Pau Rider' })]);
  fetchServiceRiders.mockReset().mockResolvedValue({ service: service(), riders: RIDERS });
  assignServiceRider.mockReset().mockResolvedValue(service({ id: RIDERS[0].id, fullName: 'Pau Rider' }));
});

describe('US-22 · assignar serveis', () => {
  it('criteri 1: la pàgina d\'administrador llista els serveis; els sense repartidor en taronja amb el botó verd «Asignar»', async () => {
    renderAt('/admin');
    const rows = (await screen.findAllByRole('row')).slice(1);
    expect(rows[0].className).toContain('admin__row--warning');
    expect(within(rows[0]).getByText('Sin asignar')).toBeTruthy();
    const assign = within(rows[0]).getByRole('link', { name: `Asignar el servicio ${shortId(SERVICE)}` });
    expect(assign.className).toContain('admin__go');
    expect(within(rows[1]).getByText('Pau Rider')).toBeTruthy();
    expect(within(rows[1]).getByRole('link', { name: /Reasignar/ })).toBeTruthy();
  });

  it('criteris 2-4: repartidors lliures i no lliures; el triat es marca en verd, «Aceptar» blau i missatge verd al panell', async () => {
    renderAt('/admin');
    const rows = (await screen.findAllByRole('row')).slice(1);
    fireEvent.click(within(rows[0]).getByRole('link', { name: /Asignar el servicio/ }));

    expect(await screen.findByRole('heading', { name: 'Repartidores libres' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Repartidores no libres' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Asignar a Rider Ocupado' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Asignar a Marta Rider' }).disabled).toBe(true);
    expect(screen.getByText('Su vehículo es pequeño')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Asignar a Pau Rider' }));
    expect(screen.getByRole('button', { name: 'Asignar a Pau Rider' }).closest('tr').className).toContain('admin__row--selected');
    const accept = screen.getByRole('button', { name: 'Aceptar' });
    expect(accept.className).toContain('admin__accept');
    fireEvent.click(accept);

    expect((await screen.findByRole('status')).textContent).toBe('Servicio id: d2000000 asignado al repartidor id: b0000000');
    expect(assignServiceRider).toHaveBeenCalledWith(SERVICE, RIDERS[0].id);
  });

  it('si l\'assignació falla, es queda a la pàgina amb l\'error', async () => {
    assignServiceRider.mockRejectedValueOnce(new ApiRequestError('El repartidor ya tiene otro servicio a esa hora', { status: 409 }));
    renderAt(`/admin/servicios/${SERVICE}/asignar`);
    fireEvent.click(await screen.findByRole('button', { name: 'Asignar a Pau Rider' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('El repartidor ya tiene otro servicio a esa hora');
  });

  it('errors en carregar: serveis i repartidors', async () => {
    fetchAdminServices.mockRejectedValueOnce(new ApiRequestError('Sin conexión'));
    const { unmount } = render(
      <MemoryRouter>
        <ServicesSection />
      </MemoryRouter>,
    );
    expect((await screen.findByRole('alert')).textContent).toMatch(/Sin conexión/);
    unmount();
    fetchAdminServices.mockResolvedValueOnce([]);
    const second = render(
      <MemoryRouter>
        <ServicesSection />
      </MemoryRouter>,
    );
    expect(await screen.findByText('No hay servicios pendientes.')).toBeTruthy();
    second.unmount();

    fetchServiceRiders.mockRejectedValueOnce(new ApiRequestError('Servicio no encontrado', { status: 404 }));
    renderAt(`/admin/servicios/${SERVICE}/asignar`);
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Repartidores libres' })).toBeTruthy();
  });
});
