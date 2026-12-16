import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ClosedDaysPage, { closedMessage, formatDay, localToday } from './ClosedDaysPage';
import { fetchClosedDays, saveClosedDays } from '../api/closedDaysApi';
import { ApiRequestError } from '../api/http';

vi.mock('../api/closedDaysApi', () => ({ fetchClosedDays: vi.fn(), saveClosedDays: vi.fn() }));

// "Avui" és el 10/12/2030: els dies anteriors no es poden tocar.
const NOW = new Date(2030, 11, 10, 12, 0);
const renderPage = () =>
  render(
    <MemoryRouter>
      <ClosedDaysPage now={NOW} />
    </MemoryRouter>,
  );
// El nom accessible és «25 · 25/12/2030» (comença pel número que es veu).
const day = (label) => screen.getByRole('button', { name: new RegExp(`^${Number(label.slice(0, 2))} · ${label}`) });

beforeEach(() => {
  fetchClosedDays.mockReset().mockResolvedValue(['2030-12-25']);
  saveClosedDays.mockReset().mockImplementation(async (days) => days);
});

describe('US-18 · ClosedDaysPage', () => {
  it('criteri 2: calendari del mes actual amb els festius ja marcats en vermell', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: /diciembre de 2030/i })).toBeTruthy();
    expect(day('25/12/2030').getAttribute('aria-pressed')).toBe('true');
    expect(day('25/12/2030').className).toContain('closed__day--closed');
    expect(day('24/12/2030').getAttribute('aria-pressed')).toBe('false');
    expect(day('09/12/2030').disabled).toBe(true);
    // Sense canvis encara no hi ha el botó d'acceptar.
    expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull();
  });

  it('criteri 2: es mou endavant i endarrere per mesos i per anys', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /diciembre de 2030/i });
    fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(screen.getByRole('heading', { name: /enero de 2031/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Año siguiente' }));
    expect(screen.getByRole('heading', { name: /enero de 2032/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Año anterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByRole('heading', { name: /diciembre de 2030/i })).toBeTruthy();
  });

  it('criteris 3-4: clicar un dia el marca en vermell, surt el botó blau i en acceptar es veu el missatge verd', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /diciembre de 2030/i });
    fireEvent.click(day('24/12/2030'));
    expect(day('24/12/2030').getAttribute('aria-pressed')).toBe('true');
    const accept = screen.getByRole('button', { name: 'Aceptar' });
    expect(accept.className).toContain('closed__accept');
    fireEvent.click(accept);
    const message = await screen.findByRole('status');
    expect(saveClosedDays).toHaveBeenCalledWith(['2030-12-24', '2030-12-25']);
    expect(message.textContent).toBe('¡Horario de asistencia modificado! Estos 2 días no se podrá reservar tu producto: 24/12/2030, 25/12/2030.');
  });

  it('desmarcar l\'únic dia deixa el calendari sense dies tancats; un error es mostra', async () => {
    renderPage();
    await screen.findByRole('heading', { name: /diciembre de 2030/i });
    fireEvent.click(day('25/12/2030'));
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect((await screen.findByRole('status')).textContent).toMatch(/No tienes ningún día cerrado/);

    fireEvent.click(day('31/12/2030'));
    saveClosedDays.mockRejectedValueOnce(new ApiRequestError('No se pueden cerrar días pasados'));
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('No se pueden cerrar días pasados');
  });

  it('si no es pot carregar, es pot tornar a provar', async () => {
    fetchClosedDays.mockRejectedValueOnce(new ApiRequestError('Sin conexión'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: /diciembre de 2030/i })).toBeTruthy();
  });

  it('utilitats de dates', () => {
    expect(localToday(new Date(2030, 0, 5))).toBe('2030-01-05');
    expect(formatDay('2030-12-24')).toBe('24/12/2030');
    expect(closedMessage(['2030-12-24'])).toBe('Este día no se podrá reservar tu producto: 24/12/2030.');
  });
});
