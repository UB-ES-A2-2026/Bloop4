import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminPage from './AdminPage';
import NewRiderPage, { missingFields } from './NewRiderPage';
import { adminSection } from '../admin/RidersSection';
import { createRider, fetchRiders } from '../api/riderOnboardingApi';
import { ApiRequestError } from '../api/http';

vi.mock('../api/riderOnboardingApi', () => ({ fetchRiders: vi.fn(), createRider: vi.fn() }));

const RIDERS = [
  { id: 'b0000000-0000-4000-8000-000000000004', fullName: 'Pau Rider', email: 'rider@example.com', vehicle: { name: 'Furgoneta' }, drivingLicense: 'B', weeklyHours: 40 },
  { id: 'b0000000-0000-4000-8000-000000000006', fullName: 'Marta Rider', email: 'rider2@example.com', vehicle: { name: 'Bicicleta de carga' }, drivingLicense: null, weeklyHours: null },
];

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin" element={<AdminPage sections={[adminSection]} />} />
        <Route path="/admin/repartidores/nuevo" element={<NewRiderPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function fill(values) {
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
const COMPLETE = {
  'Nombre completo *': 'Carlos Candidato',
  'Correo de su cuenta *': 'candidato@example.com',
  'DNI o NIE *': '12345678Z',
  'Carnet de conducir *': 'B',
  'Dirección actual *': 'Calle Mayor 1, Valencia',
  'Jornada estimada (horas/semana) *': '40',
  'Vehículo *': 'van',
};

beforeEach(() => {
  fetchRiders.mockReset().mockResolvedValue(RIDERS);
  createRider.mockReset().mockResolvedValue({ id: 'nou-id', fullName: 'Carlos Candidato' });
});

describe('US-24 · alta de repartidors', () => {
  it('criteri 1: a la pàgina d\'administrador hi ha el llistat de repartidors i, a sota, «Añadir repartidor»', async () => {
    renderAt('/admin');
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[1].textContent)).toEqual(['Pau Rider', 'Marta Rider']);
    expect(within(rows[1]).getAllByRole('cell')[5].textContent).toBe('—');
    expect(screen.getByRole('link', { name: 'Añadir repartidor' }).getAttribute('href')).toBe('/admin/repartidores/nuevo');
  });

  it('criteri 2: el qüestionari demana la informació bàsica i té el botó «Añadir» a sota', async () => {
    renderAt('/admin');
    fireEvent.click(await screen.findByRole('link', { name: 'Añadir repartidor' }));
    for (const label of [...Object.keys(COMPLETE), 'Comentarios adicionales (opcional)']) expect(screen.getByLabelText(label)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Añadir' })).toBeTruthy();
  });

  it('criteri 3: si falta informació obligatòria, missatge vermell i es queda al qüestionari', async () => {
    renderAt('/admin/repartidores/nuevo');
    fill({ ...COMPLETE, 'Dirección actual *': '   ' });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    expect(screen.getByRole('alert').textContent).toBe('Falta información obligatoria');
    expect(screen.getByLabelText('Dirección actual *').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Añadir repartidor' })).toBeTruthy();
    expect(createRider).not.toHaveBeenCalled();
  });

  it('criteri 4: amb tot omplert, el dona d\'alta i torna al panell amb el missatge verd', async () => {
    renderAt('/admin/repartidores/nuevo');
    fill({ ...COMPLETE, 'Comentarios adicionales (opcional)': 'Disponible fines de semana' });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    expect((await screen.findByRole('status')).textContent).toBe('¡Nuevo repartidor "Carlos Candidato", "nou-id" añadido!');
    expect(createRider).toHaveBeenCalledWith({
      fullName: 'Carlos Candidato',
      email: 'candidato@example.com',
      nationalId: '12345678Z',
      drivingLicense: 'B',
      address: 'Calle Mayor 1, Valencia',
      weeklyHours: 40,
      vehicleType: 'van',
      comments: 'Disponible fines de semana',
    });
  });

  it('els errors de l\'API es mostren al qüestionari', async () => {
    createRider.mockRejectedValueOnce(new ApiRequestError('El DNI o NIE no es válido', { status: 400, code: 'VALIDATION_ERROR', details: { field: 'nationalId' } }));
    renderAt('/admin/repartidores/nuevo');
    fill(COMPLETE);
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    expect((await screen.findByRole('alert')).textContent).toBe('El DNI o NIE no es válido');

    createRider.mockRejectedValueOnce(new ApiRequestError('Falta información obligatoria', { status: 400, code: 'MISSING_FIELDS', details: { fields: ['address'] } }));
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    await vi.waitFor(() => expect(screen.getByLabelText('Dirección actual *').getAttribute('aria-invalid')).toBe('true'));
  });

  it('llistat buit o amb error', async () => {
    fetchRiders.mockResolvedValueOnce([]);
    const { unmount } = renderAt('/admin');
    expect(await screen.findByText('Todavía no hay repartidores.')).toBeTruthy();
    unmount();
    fetchRiders.mockRejectedValueOnce(new ApiRequestError('Sin conexión'));
    renderAt('/admin');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Sin conexión/);
  });

  it('camps obligatoris buits', () => {
    expect(missingFields({ fullName: ' ', email: 'a', nationalId: 'b', drivingLicense: '', address: 'c', weeklyHours: '', vehicleType: 'van' })).toEqual([
      'fullName',
      'drivingLicense',
      'weeklyHours',
    ]);
  });
});
