import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SellerHoursPage from './SellerHoursPage';
import { fetchBlockedHours, saveBlockedHours } from '../api/sellerHoursApi';
import { ApiRequestError } from '../api/http';
import { blockedSummary, toBlockedList } from '../lib/sellerHours';

vi.mock('../api/sellerHoursApi', () => ({ fetchBlockedHours: vi.fn(), saveBlockedHours: vi.fn() }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <SellerHoursPage />
    </MemoryRouter>,
  );
const slot = (name) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

beforeEach(() => {
  fetchBlockedHours.mockReset().mockResolvedValue([{ weekday: 2, hour: 9 }]);
  saveBlockedHours.mockReset().mockImplementation(async (blocked) => blocked);
});

describe('US-17 · SellerHoursPage', () => {
  it('criteri 2: calendari de dilluns a diumenge amb franges d\'una hora; les bloquejades surten marcades', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Horario de atención' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Hora', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
    expect(screen.getAllByRole('rowheader').map((th) => th.textContent)).toEqual([
      '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00',
    ]);
    expect(slot('martes 09:00–10:00').getAttribute('aria-pressed')).toBe('true');
    expect(slot('lunes 09:00–10:00').getAttribute('aria-pressed')).toBe('false');
  });

  it('criteris 3-4: en clicar una franja es marca en vermell; tornar-hi a clicar la desmarca', async () => {
    renderPage();
    const monday = await screen.findByRole('button', { name: /^lunes 10:00–11:00/ });
    fireEvent.click(monday);
    expect(monday.getAttribute('aria-pressed')).toBe('true');
    expect(monday.className).toContain('hours__slot--blocked');
    fireEvent.click(monday);
    expect(monday.getAttribute('aria-pressed')).toBe('false');
  });

  it('criteri 5: el botó de baix a la dreta desa els canvis i mostra el missatge verd amb les hores i els dies', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^lunes 10:00–11:00/ }));
    fireEvent.click(slot('lunes 11:00–12:00'));
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar cambios' }));
    const message = await screen.findByRole('status');
    expect(saveBlockedHours).toHaveBeenCalledWith([{ weekday: 1, hour: 10 }, { weekday: 1, hour: 11 }, { weekday: 2, hour: 9 }]);
    expect(message.textContent).toBe(
      '¡Horario de atención modificado! Estas horas no se podrán asignar: 10:00–12:00 el lunes; 09:00–10:00 el martes.',
    );
  });

  it('sense cap hora bloquejada ho diu; un error en desar es mostra', async () => {
    fetchBlockedHours.mockResolvedValue([]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar cambios' }));
    expect((await screen.findByRole('status')).textContent).toMatch(/Atiendes en todas las franjas/);
    saveBlockedHours.mockRejectedValue(new ApiRequestError('No se pudo guardar', { status: 500 }));
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar cambios' }));
    expect((await screen.findByRole('alert')).textContent).toBe('No se pudo guardar');
  });

  it('si no es pot carregar, es pot tornar a provar', async () => {
    fetchBlockedHours.mockRejectedValueOnce(new ApiRequestError('Sin conexión'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Horario de atención' })).toBeTruthy();
    expect(fetchBlockedHours).toHaveBeenCalledTimes(2);
  });
});

describe('US-17 · lib/sellerHours', () => {
  it('agrupa les hores seguides i separa les que no ho són', () => {
    const blocked = toBlockedList(new Set(['6-15', '1-8', '6-9', '1-9']));
    expect(blocked).toEqual([{ weekday: 1, hour: 8 }, { weekday: 1, hour: 9 }, { weekday: 6, hour: 9 }, { weekday: 6, hour: 15 }]);
    expect(blockedSummary(blocked)).toBe('08:00–10:00 el lunes; 09:00–10:00 y 15:00–16:00 el sábado');
    expect(blockedSummary([{ weekday: 7, hour: 23 }])).toBe('23:00–00:00 el domingo');
    expect(blockedSummary([])).toBe('');
  });
});
