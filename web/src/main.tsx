import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { LiveProvider } from './api/LiveProvider';
import { createQueryClient } from './api/queries';
import { Layout } from './components/Layout';
import { PageLoading } from './components/StateMessages';
import { CrashPage, NotFoundPage } from './pages/ErrorPages';
import { FleetPage } from './pages/FleetPage';
import './styles.css';

const router = createBrowserRouter([
  {
    Component: Layout,
    ErrorBoundary: CrashPage,
    HydrateFallback: PageLoading,
    children: [
      { index: true, Component: FleetPage },
      // Loaded on first visit, so the start page does not download the chart code.
      { path: 'batteries/:id', lazy: () => import('./pages/BatteryPage') },
      { path: 'alerts', lazy: () => import('./pages/AlertsPage') },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <LiveProvider>
        <RouterProvider router={router} />
      </LiveProvider>
    </QueryClientProvider>
  </StrictMode>,
);
