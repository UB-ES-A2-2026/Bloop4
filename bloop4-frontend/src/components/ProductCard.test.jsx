import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProductCard from './ProductCard';
import { makeProduct } from '../test/fixtures';

describe('ProductCard', () => {
  it('mostra nom, categoria, venedor i preu per dia', () => {
    render(<ProductCard product={makeProduct()} />, { wrapper: MemoryRouter });

    expect(screen.getByRole('heading', { name: 'Altavoz activo 12" 1300 W' })).toBeTruthy();
    expect(screen.getByText('Altavoces')).toBeTruthy();
    expect(screen.getByText('Sonido Levante S.L. · Valencia')).toBeTruthy();
    // Intl separa l'import i el símbol amb un espai no separable.
    expect(screen.getByText(/^45\s€$/)).toBeTruthy();
  });

  it('mostra la primera foto de la fitxa, decorativa (el nom de l\'enllaç és el text de la targeta)', () => {
    const image = { path: '/images/products/altavoz-activo-12.svg', altText: 'Altavoz activo de 12 pulgadas visto de frente' };
    const { container } = render(<ProductCard product={makeProduct({ image })} />, { wrapper: MemoryRouter });
    const img = container.querySelector('img');
    expect(img.getAttribute('src')).toBe(image.path);
    expect(img.getAttribute('alt')).toBe('');
    expect(img.className).toContain('card__media');
    expect(container.querySelector('.card__glyph')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toMatch(/^\/productos\//);
  });

  it('sense foto mostra la il·lustració de la categoria', () => {
    const { container } = render(<ProductCard product={makeProduct({ image: null })} />, { wrapper: MemoryRouter });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.card__media .card__glyph')).toBeTruthy();
  });

  it('si la foto no carrega, mostra la il·lustració i no una imatge trencada', () => {
    const { container } = render(<ProductCard product={makeProduct({ image: { path: '/no-existeix.svg', altText: 'x' } })} />, {
      wrapper: MemoryRouter,
    });
    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.card__media .card__glyph')).toBeTruthy();
  });

  it('mostra els cèntims només si n\'hi ha', () => {
    render(<ProductCard product={makeProduct({ dailyPrice: '3.50' })} />, { wrapper: MemoryRouter });

    expect(screen.getByText(/^3,50\s€$/)).toBeTruthy();
  });
});
