import { lazy, Suspense } from 'react';
import { createBrowserRouter, useLocation } from 'react-router-dom';
import { App } from './App';
import { AdminRoute, DashboardLayout, ManagerStoreRoute } from './components/DashboardLayout';
import { LoadingState } from './components/LoadingState';
import { ProtectedRoute } from './components/ProtectedRoute';
import { loadPage, MissingPage, RouteError } from './components/RouteError';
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

const Dashboard = lazy(() => loadPage(import('./pages/Dashboard')).then(({ Dashboard }) => ({ default: Dashboard })));
const ManageOrders = lazy(() => loadPage(import('./pages/manager/ManageOrders')).then(({ ManageOrders }) => ({ default: ManageOrders })));
const Managers = lazy(() => loadPage(import('./pages/admin/Managers')).then(({ Managers }) => ({ default: Managers })));
const Transactions = lazy(() => loadPage(import('./pages/admin/Transactions')).then(({ Transactions }) => ({ default: Transactions })));
const MyOrders = lazy(() => loadPage(import('./pages/MyOrders')).then(({ MyOrders }) => ({ default: MyOrders })));
const Profile = lazy(() => loadPage(import('./pages/Profile')).then(({ Profile }) => ({ default: Profile })));
const Cart = lazy(() => loadPage(import('./pages/Cart')).then(({ Cart }) => ({ default: Cart })));
const Checkout = lazy(() => loadPage(import('./pages/Checkout')).then(({ Checkout }) => ({ default: Checkout })));
const OrderResult = lazy(() => loadPage(import('./pages/OrderResult')).then(({ OrderResult }) => ({ default: OrderResult })));

function CustomerPage({ page = 'basket' }: { page?: 'basket' | 'checkout' | 'order' }) {
  const { pathname } = useLocation();
  const Page = page === 'order' ? OrderResult : page === 'checkout' ? Checkout : Cart;
  const label = page === 'basket' ? 'Loading your basket…' : page === 'checkout' ? 'Loading checkout…' : 'Loading your order…';
  return (
    <Suspense key={pathname} fallback={<div className="shell basket-shell"><LoadingState label={label} layout="detail" /></div>}>
      <Page />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <RouteError />,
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
            { path: 'profile', element: <Profile /> },
            { path: 'orders', element: <MyOrders /> },
            { path: 'manage-orders/:id?', element: <ManageOrders /> },
            {
              element: <AdminRoute />,
              children: [
                { path: 'managers', element: <Managers /> },
                { path: 'transactions/:id?', element: <Transactions /> },
              ],
            },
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
          { path: 'checkout', element: <CustomerPage page="checkout" /> },
          { path: 'orders/:id', element: <CustomerPage page="order" /> },
        ],
      },
      { path: '*', element: <MissingPage /> },
    ],
  },
]);
