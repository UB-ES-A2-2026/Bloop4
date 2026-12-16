import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SellerBookingPage from './SellerBookingPage';
import SellerBookingRejectPage from './SellerBookingRejectPage';
import SellerBookings from '../components/SellerBookings';
import { acceptSellerBooking, fetchSellerBooking, fetchSellerBookings, rejectSellerBooking } from '../api/sellerBookingsApi';
import { ApiRequestError } from '../api/http';

vi.mock('../api/sellerBookingsApi', () => ({
  fetchSellerBookings: vi.fn(),
  fetchSellerBooking: vi.fn(),
  acceptSellerBooking: vi.fn(),
  rejectSellerBooking: vi.fn(),
}));

const booking = (response = null) => ({
  id: 'b1',
  bookingNumber: 'B4-2030-000042',
  status: 'confirmed',
  startsAt: '2030-06-15T16:00:00.000Z',
  endsAt: '2030-06-16T00:00:00.000Z',
  customer: { fullName: 'Laura Cliente' },
  deliveryAt: '2030-06-15T06:00:00.000Z',
  pickupAt: null,
  items: [{ name: 'Altavoz activo', quantity: 3, dailyPrice: '45.00', currency: 'EUR' }],
  response,
});

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/" element={<p>Página principal</p>} />
        <Route path="/vendedor" element={<SellerBookings />} />
        <Route path="/vendedor/reservas/:id" element={<SellerBookingPage />} />
        <Route path="/vendedor/reservas/:id/cancelar" element={<SellerBookingRejectPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fetchSellerBooking.mockReset().mockResolvedValue(booking());
  fetchSellerBookings.mockReset().mockResolvedValue([booking({ decision: 'accepted' })]);
  acceptSellerBooking.mockReset().mockResolvedValue(booking({ decision: 'accepted' }));
  rejectSellerBooking.mockReset().mockResolvedValue(booking({ decision: 'rejected', reason: 'x' }));
});

describe('US-19 · SellerBookingPage', () => {
  it('criteris 2-3: la pàgina de la reserva identifica la reserva i els productes reservats', async () => {
    renderAt('/vendedor/reservas/b1');
    expect(await screen.findByRole('heading', { name: 'Reserva B4-2030-000042' })).toBeTruthy();
    expect(screen.getByText('Pendiente de revisar')).toBeTruthy();
    expect(screen.getByText('3 × Altavoz activo')).toBeTruthy();
    expect(screen.getByText('Laura Cliente')).toBeTruthy();
    expect(fetchSellerBooking).toHaveBeenCalledWith('b1', expect.anything());
  });

  it('criteris 4-5: «Aceptar» (abaix a la dreta) desa la resposta i porta al perfil, on surt la reserva', async () => {
    renderAt('/vendedor/reservas/b1');
    const accept = await screen.findByRole('button', { name: 'Aceptar' });
    expect(accept.className).toContain('seller-booking__accept');
    fireEvent.click(accept);
    await screen.findByRole('heading', { name: 'Reservas' });
    const item = await screen.findByRole('listitem');
    expect(acceptSellerBooking).toHaveBeenCalledWith('b1');
    expect(within(item).getByRole('link', { name: 'Reserva B4-2030-000042' }).getAttribute('href')).toBe('/vendedor/reservas/b1');
    expect(within(item).getByText('Aceptada')).toBeTruthy();
    expect(within(item).getByText('3 × Altavoz activo')).toBeTruthy();
  });

  it('criteris 6-7: «Cancelar» (vermell, abaix a l\'esquerra) demana el motiu i «Continuar» torna a la pàgina principal', async () => {
    renderAt('/vendedor/reservas/b1');
    const cancel = await screen.findByRole('link', { name: 'Cancelar' });
    expect(cancel.className).toContain('seller-booking__cancel');
    fireEvent.click(cancel);
    const buttons = await screen.findAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Continuar']);
    fireEvent.click(buttons[0]);
    expect(screen.getByRole('alert').textContent).toBe('Explica el motivo (al menos 5 caracteres).');
    expect(rejectSellerBooking).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('¿Por qué cancelas la reserva de tu producto?'), { target: { value: '  No tenemos stock  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Página principal')).toBeTruthy();
    expect(rejectSellerBooking).toHaveBeenCalledWith('b1', 'No tenemos stock');
  });

  it('una reserva ja resposta no es pot tornar a respondre i mostra el motiu', async () => {
    fetchSellerBooking.mockResolvedValue(booking({ decision: 'rejected', reason: 'Furgoneta averiada' }));
    renderAt('/vendedor/reservas/b1');
    expect(await screen.findByText('Cancelada')).toBeTruthy();
    expect(screen.getByText('Furgoneta averiada')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull();
  });

  it('errors: no trobada, no es pot carregar o no es pot acceptar', async () => {
    fetchSellerBooking.mockRejectedValueOnce(new ApiRequestError('Reserva no encontrada', { status: 404 }));
    const { unmount } = renderAt('/vendedor/reservas/b1');
    expect(await screen.findByText('Reserva no encontrada')).toBeTruthy();
    unmount();

    fetchSellerBooking.mockRejectedValueOnce(new ApiRequestError('Sin conexión', { status: 500 }));
    renderAt('/vendedor/reservas/b1');
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    acceptSellerBooking.mockRejectedValueOnce(new ApiRequestError('Ya has respondido a esta reserva', { status: 409 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Ya has respondido a esta reserva');
  });

  it('un error en cancel·lar es mostra i es queda al formulari', async () => {
    rejectSellerBooking.mockRejectedValueOnce(new ApiRequestError('Esta reserva ya no se puede modificar', { status: 409 }));
    renderAt('/vendedor/reservas/b1/cancelar');
    fireEvent.change(screen.getByLabelText('¿Por qué cancelas la reserva de tu producto?'), { target: { value: 'No tenemos stock' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Esta reserva ya no se puede modificar');
  });
});

describe('US-19 · SellerBookings (secció del panell)', () => {
  it('sense reserves ho diu; si falla, avisa', async () => {
    fetchSellerBookings.mockResolvedValueOnce([]);
    const { unmount } = renderAt('/vendedor');
    expect(await screen.findByText('Todavía no tienes reservas.')).toBeTruthy();
    unmount();
    fetchSellerBookings.mockRejectedValueOnce(new ApiRequestError('error'));
    renderAt('/vendedor');
    expect((await screen.findByRole('alert')).textContent).toBe('No se pudieron cargar tus reservas.');
  });
});
