import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { App, MissingPage } from './App';
import { DashboardLayout, ManagerStoreRoute } from './components/DashboardLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Dashboard } from './pages/Dashboard';
import { ForgotPassword } from './pages/ForgotPassword';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { ProductDetails } from './pages/ProductDetails';
import { Register } from './pages/Register';
import { ResetPassword } from './pages/ResetPassword';
import { Shop } from './pages/Shop';
import { AddProduct } from './pages/manager/AddProduct';
import { EditProduct } from './pages/manager/EditProduct';
import { MyStore } from './pages/manager/MyStore';

const Cart = lazy(() => import('./pages/Cart').then(({ Cart }) => ({ default: Cart })));
const Checkout = lazy(() => import('./pages/Checkout').then(({ Checkout }) => ({ default: Checkout })));

function CustomerPage({ checkout = false }: { checkout?: boolean }) {
  return (
    <Suspense fallback={<div className="shell basket-shell"><p className="basket-update" role="status">
      {checkout ? 'Loading checkout…' : 'Loading your basket…'}
    </p></div>}>
      {checkout ? <Checkout /> : <Cart />}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: 'shop', element: <Shop /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
      { element: <ProtectedRoute product />, children: [{ path: 'products/:id', element: <ProductDetails /> }] },
      {
        element: <ProtectedRoute />,
        children: [{
          path: 'dashboard',
          element: <DashboardLayout />,
          children: [
            { index: true, element: <Dashboard /> },
            {
              path: 'my-store',
              element: <ManagerStoreRoute />,
              children: [
                { index: true, element: <MyStore /> },
                { path: 'add', element: <AddProduct /> },
                { path: ':id/edit', element: <EditProduct /> },
              ],
            },
          ],
        }],
      },
      {
        element: <ProtectedRoute customer />,
        children: [
          { path: 'cart', element: <CustomerPage /> },
          { path: 'checkout', element: <CustomerPage checkout /> },
        ],
      },
      { path: '*', element: <MissingPage /> },
    ],
  },
]);
