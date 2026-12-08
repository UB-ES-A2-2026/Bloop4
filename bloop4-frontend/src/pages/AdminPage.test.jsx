// Panell d'administració comú del Sprint 3 (idèntic a US-22, US-23 i US-24): pestanyes, seccions i
// el missatge en verd quan s'hi torna després d'una acció.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminPage, { ADMIN_SECTIONS } from './AdminPage';

function renderWith(sections, state) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/admin', state }]}>
      <AdminPage sections={sections} />
    </MemoryRouter>,
  );
}

describe('Sprint 3 · AdminPage', () => {
  it('mostra les seccions per ordre i les pestanyes a dalt', () => {
    const sections = [
      { order: 1, Component: () => <p>Primera</p> },
      { order: 2, tab: { to: '/admin/incidencias', label: 'Incidencias' } },
      { order: 3, Component: () => <p>Tercera</p> },
    ];
    renderWith(sections);
    expect(screen.getByRole('heading', { name: 'Panel de administración' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Incidencias' }).getAttribute('href')).toBe('/admin/incidencias');
    const texts = screen.getAllByText(/Primera|Tercera/).map((el) => el.textContent);
    expect(texts).toEqual(['Primera', 'Tercera']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sense seccions ho diu, i mostra el missatge en verd de l\'última acció', () => {
    renderWith([], { flash: 'Servicio id: abc asignado al repartidor id: xyz' });
    expect(screen.getByRole('status').textContent).toBe('Servicio id: abc asignado al repartidor id: xyz');
    expect(screen.getByText('Elige una sección del panel.')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('troba sol les seccions de src/admin/', () => {
    expect(Array.isArray(ADMIN_SECTIONS)).toBe(true);
    for (const section of ADMIN_SECTIONS) expect(typeof section.order).toBe('number');
  });
});
