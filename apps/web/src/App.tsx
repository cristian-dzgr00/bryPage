import { lazy, Suspense } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ScrollManager } from './components/ScrollManager';
import { CartDrawer } from './components/store/CartDrawer';
import { WhatsAppFab } from './components/WhatsAppFab';
import { useReveal } from './hooks/useReveal';
import { AccountPage } from './pages/AccountPage';
import { CartPage } from './pages/CartPage';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrderPage } from './pages/OrderPage';
import { ProductPage } from './pages/ProductPage';
import { ShopPage } from './pages/ShopPage';
import { AccountProvider } from './state/account';
import { CartProvider } from './state/cart';
import { SiteProvider } from './state/site';
import './styles/store.css';

// El panel se carga aparte: los compradores no descargan su código
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

function StoreLayout() {
  useReveal();
  return (
    <>
      <a className="skip" href="#main">
        Ir al contenido
      </a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <WhatsAppFab />
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <SiteProvider>
        <AccountProvider>
          <CartProvider>
            <ScrollManager />
            <Routes>
              <Route element={<StoreLayout />}>
                <Route index element={<HomePage />} />
                <Route path="tienda" element={<ShopPage />} />
                <Route path="producto/:slug" element={<ProductPage />} />
                <Route path="bolsa" element={<CartPage />} />
                <Route path="pedido/:id" element={<OrderPage />} />
                <Route path="ingresar" element={<LoginPage />} />
                <Route path="cuenta" element={<AccountPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route
                path="admin/*"
                element={
                  <Suspense fallback={<div className="admin-loading">Cargando panel…</div>}>
                    <AdminApp />
                  </Suspense>
                }
              />
            </Routes>
          </CartProvider>
        </AccountProvider>
      </SiteProvider>
    </BrowserRouter>
  );
}
