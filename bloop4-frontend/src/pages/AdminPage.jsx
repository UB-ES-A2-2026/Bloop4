import { Link, useLocation } from 'react-router-dom';
import './AdminPage.css';

// Sprint 3: el panell del responsable d'operacions és comú a US-22, US-23 i US-24 (aquest fitxer és
// idèntic a les tres històries). Cada història hi afegeix un fitxer a src/admin/ que exporta
// `adminSection = { order, Component?, tab?: { to, label } }`, i el panell el troba sol: així cap
// història no depèn d'una altra i poden arribar a `dev` en qualsevol ordre.
const modules = import.meta.glob('../admin/*.jsx', { eager: true });
export const ADMIN_SECTIONS = Object.values(modules)
  .map((module) => module.adminSection)
  .filter(Boolean)
  .sort((a, b) => a.order - b.order);

/**
 * Pàgina /admin: les pestanyes (a dalt a la dreta) i les seccions de les històries, en ordre. Si s'hi
 * arriba després d'una acció (`location.state.flash`), mostra el missatge en verd.
 */
export default function AdminPage({ sections = ADMIN_SECTIONS }) {
  const location = useLocation();
  const flash = location.state?.flash;
  const tabs = sections.filter((section) => section.tab);
  const blocks = sections.filter((section) => section.Component);

  return (
    <section className="detail-page" aria-labelledby="admin-title">
      <div className="admin__header">
        <div>
          <div className="eyebrow">Responsable de operaciones</div>
          <h1 id="admin-title" className="detail__title">Panel de administración</h1>
        </div>
        {tabs.length > 0 && (
          <nav className="admin__tabs" aria-label="Secciones del panel">
            {tabs.map((section) => (
              <Link key={section.tab.to} className="btn-outline" to={section.tab.to}>
                {section.tab.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {flash && (
        <div className="booking__notice booking__notice--ok admin__flash" role="status">
          <p>{flash}</p>
        </div>
      )}
      {blocks.map((section) => (
        <section.Component key={section.order} />
      ))}
      {blocks.length === 0 && <p className="form__hint">Elige una sección del panel.</p>}
    </section>
  );
}
