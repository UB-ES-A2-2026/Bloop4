import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Catalog from './components/Catalog';
import BecomeSellerPage from './pages/BecomeSellerPage';
import VerifyBanner from './components/VerifyBanner';
import RequireRole from './auth/RequireRole';
import LoginPage from './pages/LoginPage';
import ProductDetail from './pages/ProductDetail';
import RegisterPage from './pages/RegisterPage';
import CartPage from './pages/CartPage';
import SellerHome from './pages/SellerHome';
import SellerProductForm from './pages/SellerProductForm';
import VerifyEmailPage from './pages/VerifyEmailPage';
// ── US-24 ──
import NewRiderPage from './pages/NewRiderPage';
import BookingPage from './pages/BookingPage';
// ── US-23 ──
import IncidentsPanelPage from './pages/IncidentsPanelPage';
import BookingsPage from './pages/BookingsPage';
// ── US-22 ──
import AssignServicePage from './pages/AssignServicePage';
import RiderServicePage from './pages/RiderServicePage';
// Sprint 3 · panell d'administració comú (idèntic a US-22, US-23 i US-24)
import AdminPage from './pages/AdminPage';
// Sprint 2: cada història importa les seves pàgines dins de la seva zona (vegeu CONTRIBUTING.md).
// ── US-17 ──
import SellerHoursPage from './pages/SellerHoursPage';
// ── US-08 ──
import MockPaymentPage from './pages/MockPaymentPage';
// ── US-18 ──
import ClosedDaysPage from './pages/ClosedDaysPage';
// ── US-14 ──
import AvailableServicesPage from './pages/AvailableServicesPage';
// ── US-19 ──
import SellerBookingPage from './pages/SellerBookingPage';
import SellerBookingRejectPage from './pages/SellerBookingRejectPage';
// ── US-15 ──
import MyServicesPage from './pages/MyServicesPage';
// ── US-20 ──
import SellerProfilePage from './pages/SellerProfilePage';
// ── US-11 ──
import ProofPage from './pages/ProofPage';
import SellerServicesPage from './pages/SellerServicesPage';
// ── US-21 ──
import ContactCustomerPage from './pages/ContactCustomerPage';
// ── fi de les zones ──

function NotFoundPage() {
  return (
    <div className="empty-state" role="status">
      <h1 className="empty-state__title">Página no encontrada</h1>
      <Link className="btn-primary" to="/">Ir al catálogo</Link>
    </div>
  );
}

export default function App() {
  return (
    <div className="app">
      <Navbar />
      <main className="main">
        <VerifyBanner />
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route
            path="/hazte-vendedor"
            element={
              <RequireRole roles={['customer']}>
                <BecomeSellerPage />
              </RequireRole>
            }
          />
          <Route path="/productos/:id" element={<ProductDetail />} />
          {/* ── US-22 ── */}
          <Route
            path="/admin/servicios/:id/asignar"
            element={
              <RequireRole roles={['admin']}>
                <AssignServicePage />
              </RequireRole>
            }
          />
          <Route path="/iniciar-sesion" element={<LoginPage />} />
          {/* ── US-23 ── */}
          <Route
            path="/admin/incidencias"
            element={
              <RequireRole roles={['admin']}>
                <IncidentsPanelPage />
              </RequireRole>
            }
          />
          <Route path="/registro" element={<RegisterPage />} />
          {/* ── US-24 ── */}
          <Route
            path="/admin/repartidores/nuevo"
            element={
              <RequireRole roles={['admin']}>
                <NewRiderPage />
              </RequireRole>
            }
          />
          <Route path="/verificar" element={<VerifyEmailPage />} />
          <Route
            path="/reserva"
            element={
              <RequireRole roles={['customer']}>
                <CartPage />
              </RequireRole>
            }
          />
          <Route
            path="/vendedor"
            element={
              <RequireRole roles={['seller']}>
                <SellerHome />
              </RequireRole>
            }
          />
          <Route
            path="/vendedor/productos/nuevo"
            element={
              <RequireRole roles={['seller']}>
                <SellerProductForm />
              </RequireRole>
            }
          />
          <Route
            path="/vendedor/productos/:id"
            element={
              <RequireRole roles={['seller']}>
                <SellerProductForm />
              </RequireRole>
            }
          />
          {/* Sprint 2 · fonaments: les reserves del client i el detall d'un servei del rider. */}
          <Route
            path="/reservas"
            element={
              <RequireRole roles={['customer']}>
                <BookingsPage />
              </RequireRole>
            }
          />
          <Route
            path="/reservas/:id"
            element={
              <RequireRole roles={['customer']}>
                <BookingPage />
              </RequireRole>
            }
          />
          <Route
            path="/repartidor/servicios/:id"
            element={
              <RequireRole roles={['rider']}>
                <RiderServicePage />
              </RequireRole>
            }
          />
          {/* Sprint 3 · panell d'administració comú (idèntic a US-22, US-23 i US-24) */}
          <Route
            path="/admin"
            element={
              <RequireRole roles={['admin']}>
                <AdminPage />
              </RequireRole>
            }
          />
          {/* Sprint 2 · zones de les històries: cada història afegeix les seves rutes dins de la seva. */}
          {/* ── US-17 ── */}
          <Route
            path="/vendedor/horario"
            element={
              <RequireRole roles={['seller']}>
                <SellerHoursPage />
              </RequireRole>
            }
          />
          {/* ── US-08 ── */}
          <Route
            path="/pago-simulado"
            element={
              <RequireRole roles={['customer']}>
                <MockPaymentPage />
              </RequireRole>
            }
          />
          {/* ── US-18 ── */}
          <Route
            path="/vendedor/vacaciones"
            element={
              <RequireRole roles={['seller']}>
                <ClosedDaysPage />
              </RequireRole>
            }
          />
          {/* ── US-14 ── */}
          <Route
            path="/repartidor/disponibles"
            element={
              <RequireRole roles={['rider']}>
                <AvailableServicesPage />
              </RequireRole>
            }
          />
          {/* ── US-19 ── */}
          <Route
            path="/vendedor/reservas/:id"
            element={
              <RequireRole roles={['seller']}>
                <SellerBookingPage />
              </RequireRole>
            }
          />
          <Route
            path="/vendedor/reservas/:id/cancelar"
            element={
              <RequireRole roles={['seller']}>
                <SellerBookingRejectPage />
              </RequireRole>
            }
          />
          {/* ── US-15 ── */}
          <Route
            path="/repartidor"
            element={
              <RequireRole roles={['rider']}>
                <MyServicesPage />
              </RequireRole>
            }
          />
          {/* ── US-20 ── */}
          <Route path="/empresas/:id" element={<SellerProfilePage />} />
          {/* ── US-11 ── */}
          <Route
            path="/vendedor/servicios"
            element={
              <RequireRole roles={['seller']}>
                <SellerServicesPage />
              </RequireRole>
            }
          />
          <Route
            path="/pruebas/:id"
            element={
              <RequireRole roles={['customer', 'seller', 'rider', 'admin']}>
                <ProofPage />
              </RequireRole>
            }
          />
          {/* ── US-21 ── */}
          <Route
            path="/repartidor/servicios/:id/contactar"
            element={
              <RequireRole roles={['rider']}>
                <ContactCustomerPage />
              </RequireRole>
            }
          />
          {/* ── fi de les zones ── */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}
