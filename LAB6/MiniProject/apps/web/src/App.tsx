import { Route, Routes } from 'react-router';

import { AuthProvider } from './auth/AuthProvider.tsx';
import { Layout } from './components/Layout.tsx';
import { DossierPage } from './pages/DossierPage.tsx';
import { EvidencePage } from './pages/EvidencePage.tsx';
import { MatchdayPage } from './pages/MatchdayPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ReelsPage } from './pages/ReelsPage.tsx';
import { LiveProvider } from './state/LiveProvider.tsx';

export function App() {
  return (
    <AuthProvider>
      <LiveProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<EvidencePage />} />
            <Route path="reels" element={<ReelsPage />} />
            <Route path="dossier/:id" element={<DossierPage />} />
            <Route path="matchday" element={<MatchdayPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </LiveProvider>
    </AuthProvider>
  );
}
