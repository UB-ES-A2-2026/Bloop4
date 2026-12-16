import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SellerProfilePage, { starsFor } from './SellerProfilePage';
import { fetchSellerProfile } from '../api/sellerProfileApi';
import { ApiRequestError } from '../api/http';

vi.mock('../api/sellerProfileApi', () => ({ fetchSellerProfile: vi.fn() }));

const PROFILE = {
  id: 's1',
  legalName: 'Sonido Levante S.L.',
  city: 'Valencia',
  description: 'Sonido profesional para eventos.',
  rating: { average: '4.3', count: 7 },
  productCount: 2,
  products: [
    { id: 'p1', name: 'Altavoz activo', dailyPrice: '45.00', currency: 'EUR', rating: { average: '4.5', count: 2 } },
    { id: 'p2', name: 'Foco PAR', dailyPrice: '8.00', currency: 'EUR', rating: { average: null, count: 0 } },
  ],
};

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/empresas/:id" element={<SellerProfilePage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  fetchSellerProfile.mockReset().mockResolvedValue(PROFILE);
});

describe('US-20 · SellerProfilePage', () => {
  it('criteri 3: el perfil públic mostra la mitjana de valoracions de l\'empresa i la seva informació', async () => {
    renderAt('/empresas/s1');
    expect(await screen.findByRole('heading', { name: 'Sonido Levante S.L.' })).toBeTruthy();
    expect(fetchSellerProfile).toHaveBeenCalledWith('s1', expect.anything());
    expect(screen.getByLabelText('Valoración media de la empresa: 4,3 de 5 (7 valoraciones)')).toBeTruthy();
    expect(screen.getByText('Media de todas las valoraciones de sus productos.')).toBeTruthy();
    expect(screen.getByText('Sonido profesional para eventos.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Productos (2)' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Altavoz activo' }).getAttribute('href')).toBe('/productos/p1');
    expect(screen.getAllByText('Sin valoraciones todavía')).toHaveLength(1);
  });

  it('una empresa sense valoracions ni productes', async () => {
    fetchSellerProfile.mockResolvedValue({ ...PROFILE, description: null, rating: { average: null, count: 0 }, productCount: 0, products: [] });
    renderAt('/empresas/s1');
    expect(await screen.findByText('Esta empresa todavía no tiene productos publicados.')).toBeTruthy();
    expect(screen.getByText('Sin valoraciones todavía')).toBeTruthy();
  });

  it('una empresa que no existeix i un error amb reintent', async () => {
    fetchSellerProfile.mockRejectedValueOnce(new ApiRequestError('Empresa no encontrada', { status: 404 }));
    const { unmount } = renderAt('/empresas/x');
    expect(await screen.findByRole('heading', { name: 'Empresa no encontrada' })).toBeTruthy();
    unmount();
    fetchSellerProfile.mockRejectedValueOnce(new ApiRequestError('Sin conexión', { status: 500 }));
    renderAt('/empresas/s1');
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Sonido Levante S.L.' })).toBeTruthy();
  });

  it('estrelles de la mitjana arrodonida', () => {
    expect(starsFor('4.5')).toBe('★★★★★');
    expect(starsFor('4.4')).toBe('★★★★☆');
    expect(starsFor('1.0')).toBe('★☆☆☆☆');
  });
});
