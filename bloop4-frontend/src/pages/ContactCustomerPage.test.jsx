import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ContactCustomerPage, { formatPhone } from './ContactCustomerPage';
import MyServicesPage from './MyServicesPage';
import { fetchCustomerContact } from '../api/riderContactApi';
import { fetchMyServices } from '../api/riderApi';
import { ApiRequestError } from '../api/http';
import { makeAssignedService } from '../test/fixtures';

vi.mock('../api/riderContactApi', () => ({ fetchCustomerContact: vi.fn() }));
vi.mock('../api/riderApi', () => ({ fetchMyServices: vi.fn() }));

const CONTACT = { serviceId: 's1', status: 'in_transit', customer: { fullName: 'Laura Cliente' }, phone: '+34600111222' };

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/repartidor" element={<MyServicesPage />} />
        <Route path="/repartidor/servicios/:id/contactar" element={<ContactCustomerPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  fetchCustomerContact.mockReset().mockResolvedValue(CONTACT);
  fetchMyServices.mockReset().mockResolvedValue([
    makeAssignedService({ id: 's1', status: 'in_transit' }),
    makeAssignedService({ id: 's2', status: 'assigned' }),
  ]);
  setVisibility('visible');
});

describe('US-21 · contactar el client', () => {
  it('criteri 1: al seu perfil, el servei que està entregant ara té el botó «Contactar»', async () => {
    renderAt('/repartidor?dia=2030-06-15');
    const [current, next] = await screen.findAllByRole('listitem');
    expect(within(current).getByRole('link', { name: 'Contactar' }).getAttribute('href')).toBe('/repartidor/servicios/s1/contactar');
    expect(within(next).queryByRole('link', { name: 'Contactar' })).toBeNull();
  });

  it('criteri 2: pot triar entre enviar un missatge o trucar', async () => {
    renderAt('/repartidor/servicios/s1/contactar');
    expect(await screen.findByRole('heading', { name: 'Laura Cliente' })).toBeTruthy();
    expect(screen.getByText('+34 600 111 222')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Enviar mensaje' }).getAttribute('href')).toBe('sms:+34600111222');
    expect(screen.getByRole('link', { name: 'Llamar' }).getAttribute('href')).toBe('tel:+34600111222');
    expect(fetchCustomerContact).toHaveBeenCalledWith('s1', expect.anything());
  });

  it('criteris 3-4: la trucada l\'obre el dispositiu i, en tornar a l\'aplicació, va a la pestanya del perfil', async () => {
    renderAt('/repartidor/servicios/s1/contactar');
    const call = await screen.findByRole('link', { name: 'Llamar' });
    // Tornar a l'aplicació sense haver trucat no fa res.
    setVisibility('visible');
    expect(screen.getByRole('heading', { name: 'Laura Cliente' })).toBeTruthy();

    // jsdom no sap obrir enllaços tel:; el telèfon real sí.
    call.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(call);
    setVisibility('hidden');
    expect(screen.getByRole('heading', { name: 'Laura Cliente' })).toBeTruthy();
    setVisibility('visible');
    expect(await screen.findByRole('heading', { name: 'Mis servicios' })).toBeTruthy();
  });

  it('sense telèfon ho diu; si no es pot contactar, torna als serveis', async () => {
    fetchCustomerContact.mockResolvedValueOnce({ ...CONTACT, phone: null });
    const { unmount } = renderAt('/repartidor/servicios/s1/contactar');
    expect(await screen.findByText('El cliente no ha dejado ningún teléfono')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Llamar' })).toBeNull();
    unmount();

    fetchCustomerContact.mockRejectedValueOnce(new ApiRequestError('Solo puedes contactar con el cliente de un servicio asignado o en curso', { status: 409 }));
    renderAt('/repartidor/servicios/s1/contactar');
    fireEvent.click(await screen.findByRole('button', { name: 'Volver a mis servicios' }));
    expect(await screen.findByRole('heading', { name: 'Mis servicios' })).toBeTruthy();
  });

  it('format del telèfon', () => {
    expect(formatPhone('+34600111222')).toBe('+34 600 111 222');
    expect(formatPhone('963123456')).toBe('963 123 456');
    expect(formatPhone('+1234')).toBe('+1234');
  });
});
