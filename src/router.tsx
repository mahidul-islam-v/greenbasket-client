import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, useLocation } from 'react-router-dom';
import { App } from './App';
import { AdminRoute, DashboardLayout, ManagerStoreRoute } from './components/DashboardLayout';
import { LoadingState } from './components/LoadingState';
import { ProtectedRoute } from './components/ProtectedRoute';
import { loadPage, MissingPage, RouteError } from './components/RouteError';
import { Home } from './pages/Home';
import { ProductDetails } from './pages/ProductDetails';
import { Shop } from './pages/Shop';

const ForgotPassword = lazy(() => loadPage(import('./pages/ForgotPassword')).then(({ ForgotPassword }) => ({ default: ForgotPassword })));
const Login = lazy(() => loadPage(import('./pages/Login')).then(({ Login }) => ({ default: Login })));
const Register = lazy(() => loadPage(import('./pages/Register')).then(({ Register }) => ({ default: Register })));
const ResetPassword = lazy(() => loadPage(import('./pages/ResetPassword')).then(({ ResetPassword }) => ({ default: ResetPassword })));
const AddProduct = lazy(() => loadPage(import('./pages/manager/AddProduct')).then(({ AddProduct }) => ({ default: AddProduct })));
const EditProduct = lazy(() => loadPage(import('./pages/manager/EditProduct')).then(({ EditProduct }) => ({ default: EditProduct })));
const MyStore = lazy(() => loadPage(import('./pages/manager/MyStore')).then(({ MyStore }) => ({ default: MyStore })));
const Dashboard = lazy(() => loadPage(import('./pages/Dashboard')).then(({ Dashboard }) => ({ default: Dashboard })));
const ManageOrders = lazy(() => loadPage(import('./pages/manager/ManageOrders')).then(({ ManageOrders }) => ({ default: ManageOrders })));
const Managers = lazy(() => loadPage(import('./pages/admin/Managers')).then(({ Managers }) => ({ default: Managers })));
const Transactions = lazy(() => loadPage(import('./pages/admin/Transactions')).then(({ Transactions }) => ({ default: Transactions })));
const MyOrders = lazy(() => loadPage(import('./pages/MyOrders')).then(({ MyOrders }) => ({ default: MyOrders })));
const Profile = lazy(() => loadPage(import('./pages/Profile')).then(({ Profile }) => ({ default: Profile })));
const Cart = lazy(() => loadPage(import('./pages/Cart')).then(({ Cart }) => ({ default: Cart })));
const Checkout = lazy(() => loadPage(import('./pages/Checkout')).then(({ Checkout }) => ({ default: Checkout })));
const OrderResult = lazy(() => loadPage(import('./pages/OrderResult')).then(({ OrderResult }) => ({ default: OrderResult })));

function AccountPage({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <Suspense key={pathname} fallback={<div className="shell auth-shell"><LoadingState label="Loading account page…" /></div>}>
      {children}
    </Suspense>
  );
}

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
      { path: 'login', element: <AccountPage><Login /></AccountPage> },
      { path: 'register', element: <AccountPage><Register /></AccountPage> },
      { path: 'forgot-password', element: <AccountPage><ForgotPassword /></AccountPage> },
      { path: 'reset-password', element: <AccountPage><ResetPassword /></AccountPage> },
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
