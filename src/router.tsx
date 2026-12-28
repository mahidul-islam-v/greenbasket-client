import { createBrowserRouter } from 'react-router-dom';
import { App, MissingPage } from './App';
import { DashboardLayout, ManagerStoreRoute } from './components/DashboardLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Dashboard } from './pages/Dashboard';
import { ForgotPassword } from './pages/ForgotPassword';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ResetPassword } from './pages/ResetPassword';
import { AddProduct } from './pages/manager/AddProduct';
import { EditProduct } from './pages/manager/EditProduct';
import { MyStore } from './pages/manager/MyStore';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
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
      { path: '*', element: <MissingPage /> },
    ],
  },
]);
