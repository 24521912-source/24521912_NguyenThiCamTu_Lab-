import { Route, Routes } from 'react-router';

import { AuthProvider } from './auth/AuthProvider.tsx';
import { Layout } from './components/Layout.tsx';
import { Page } from './components/Page.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { LiveProvider } from './state/LiveProvider.tsx';

export function App() {
  return (
    <AuthProvider>
      <LiveProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Page title="Evidence" />} />
            <Route path="reels" element={<Page title="Handcam reels" />} />
            <Route path="matchday" element={<Page title="Man Dan FC" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </LiveProvider>
    </AuthProvider>
  );
}
