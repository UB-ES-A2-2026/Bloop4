import { useState } from 'react';
import ProductVisual from './ProductVisual';

/**
 * Foto d'un producte amb la il·lustració de la categoria com a reserva: si no hi ha foto o no
 * carrega, es veu la il·lustració (mai una imatge trencada). Ho fan servir la targeta del catàleg
 * i la fitxa.
 *
 * `onError`: si s'indica, qui el fa servir decideix què fer quan la foto falla (la galeria passa a
 * la següent); si no, es mostra la il·lustració.
 */
export default function ProductImage({ product, image, className = 'card__media', alt, width = 800, height = 640, onError }) {
  const [failedPath, setFailedPath] = useState(null);

  if (!image?.path || image.path === failedPath) return <ProductVisual product={product} className={className} />;

  return (
    <img
      className={`${className} product-image`}
      src={image.path}
      alt={alt ?? image.altText ?? ''}
      width={width}
      height={height}
      loading="lazy"
      onError={() => (onError ? onError(image) : setFailedPath(image.path))}
    />
  );
}
