import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import StatusPanel from '../components/StatusPanel';
import { fetchSellerProfile } from '../api/sellerProfileApi';
import { formatPrice } from '../lib/format';
import './SellerProfilePage.css';

const ratingFormat = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "★★★★☆" arrodonint la mitjana a l'estrella més propera. */
export function starsFor(average) {
  const full = Math.round(Number(average));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

/** Valoració mitjana amb les estrelles i el nombre de valoracions, o «Sin valoraciones». */
export function RatingSummary({ rating, label }) {
  if (!rating?.count) return <span className="form__hint">Sin valoraciones todavía</span>;
  return (
    <span className="seller-profile__rating" role="img" aria-label={`${label}: ${ratingFormat.format(rating.average)} de 5 (${rating.count} valoraciones)`}>
      <span aria-hidden="true" className="seller-profile__stars">{starsFor(rating.average)}</span>{' '}
      <strong aria-hidden="true">{ratingFormat.format(rating.average)}</strong>{' '}
      <span aria-hidden="true" className="form__hint">({rating.count} {rating.count === 1 ? 'valoración' : 'valoraciones'})</span>
    </span>
  );
}

/**
 * Pàgina /empresas/:id (US-20): perfil públic d'una empresa arrendadora, amb la valoració mitjana de
 * tots els seus productes, la seva presentació i els productes que té publicats.
 */
export default function SellerProfilePage() {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading', profile: null, error: null });

  const load = useCallback(() => {
    const controller = new AbortController();
    setState({ status: 'loading', profile: null, error: null });
    fetchSellerProfile(id, { signal: controller.signal })
      .then((profile) => setState({ status: 'success', profile, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: error.status === 404 || error.status === 400 ? 'notFound' : 'error', profile: null, error });
      });
    return () => controller.abort();
  }, [id]);
  useEffect(load, [load]);

  if (state.status === 'loading') return <div className="skeleton detail__skeleton" aria-busy="true" aria-label="Cargando la empresa" />;
  if (state.status === 'notFound') {
    return (
      <div className="empty-state" role="status">
        <h1 className="empty-state__title">Empresa no encontrada</h1>
        <Link className="btn-primary" to="/">Ir al catálogo</Link>
      </div>
    );
  }
  if (state.status === 'error') {
    return <StatusPanel role="alert" title="No se pudo cargar la empresa" text={state.error?.message} actionLabel="Reintentar" onAction={load} />;
  }

  const { profile } = state;
  return (
    <section className="detail-page" aria-labelledby="seller-profile-title">
      <div className="eyebrow">Empresa arrendadora</div>
      <h1 id="seller-profile-title" className="detail__title">{profile.legalName}</h1>
      <p className="card__vendor">{profile.city}</p>

      <div className="seller-profile__summary">
        <h2 className="detail__subtitle">Valoración media</h2>
        <RatingSummary rating={profile.rating} label="Valoración media de la empresa" />
        <p className="form__hint">Media de todas las valoraciones de sus productos.</p>
      </div>

      {profile.description && <p className="auth-page__text">{profile.description}</p>}

      <h2 className="detail__subtitle">Productos ({profile.productCount})</h2>
      {profile.products.length === 0 ? (
        <p className="form__hint">Esta empresa todavía no tiene productos publicados.</p>
      ) : (
        <ul className="seller-profile__products">
          {profile.products.map((product) => (
            <li key={product.id} className="booking__line">
              <Link to={`/productos/${product.id}`}>{product.name}</Link>
              <RatingSummary rating={product.rating} label={`Valoración de ${product.name}`} />
              <strong>{formatPrice(product.dailyPrice, product.currency)}/día</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
