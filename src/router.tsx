import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { App, MissingPage } from './App';
import { AdminRoute, DashboardLayout, ManagerStoreRoute } from './components/DashboardLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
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

const Dashboard = lazy(() => import('./pages/Dashboard').then(({ Dashboard }) => ({ default: Dashboard })));
const ManageOrders = lazy(() => import('./pages/manager/ManageOrders').then(({ ManageOrders }) => ({ default: ManageOrders })));
const Managers = lazy(() => import('./pages/admin/Managers').then(({ Managers }) => ({ default: Managers })));
const Transactions = lazy(() => import('./pages/admin/Transactions').then(({ Transactions }) => ({ default: Transactions })));
const MyOrders = lazy(() => import('./pages/MyOrders').then(({ MyOrders }) => ({ default: MyOrders })));
const Profile = lazy(() => import('./pages/Profile').then(({ Profile }) => ({ default: Profile })));
const Cart = lazy(() => import('./pages/Cart').then(({ Cart }) => ({ default: Cart })));
const Checkout = lazy(() => import('./pages/Checkout').then(({ Checkout }) => ({ default: Checkout })));
const OrderResult = lazy(() => import('./pages/OrderResult').then(({ OrderResult }) => ({ default: OrderResult })));

function CustomerPage({ page = 'basket' }: { page?: 'basket' | 'checkout' | 'order' }) {
  const Page = page === 'order' ? OrderResult : page === 'checkout' ? Checkout : Cart;
  return (
    <Suspense fallback={<div className="shell basket-shell"><p className="basket-update" role="status">
      {page === 'basket' ? 'Loading your basket…' : page === 'checkout' ? 'Loading checkout…' : 'Loading your order…'}
    </p></div>}>
      <Page />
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
