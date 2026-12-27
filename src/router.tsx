import { createBrowserRouter } from 'react-router-dom';
import { AccountPreview, App, MissingPage } from './App';
import { Home } from './pages/Home';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: 'login', element: <AccountPreview mode="login" /> },
      { path: 'register', element: <AccountPreview mode="register" /> },
      { path: '*', element: <MissingPage /> },
    ],
  },
]);
