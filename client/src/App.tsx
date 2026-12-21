import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { VoiceProvider } from './context/VoiceContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';

// Lazy-load heavy pages (Recharts, Leaflet, PDF/Report) so initial Android load is tiny & fast
const FindBusinessPage = lazy(() =>
  import('./pages/FindBusinessPage').then((m) => ({ default: m.FindBusinessPage }))
);
const MarketAnalysisPage = lazy(() =>
  import('./pages/MarketAnalysisPage').then((m) => ({ default: m.MarketAnalysisPage }))
);
const FeasibilityPage = lazy(() =>
  import('./pages/FeasibilityPage').then((m) => ({ default: m.FeasibilityPage }))
);
const LoanAssistantPage = lazy(() =>
  import('./pages/LoanAssistantPage').then((m) => ({ default: m.LoanAssistantPage }))
);
const RepaymentPage = lazy(() =>
  import('./pages/RepaymentPage').then((m) => ({ default: m.RepaymentPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);

const PageLoader: React.FC = () => (
  <div className="flex flex-col items-center justify-center py-24 px-4 gap-3 text-center">
    <div className="h-10 w-10 rounded-full border-4 border-forest-tint border-t-forest animate-spin" />
    <div className="text-sm font-bold text-forest">लोड हो रहा है… / લોડ થઈ રહ્યું છે… / Loading…</div>
  </div>
);

export const App: React.FC = () => {
  return (
    <AppProvider>
      <VoiceProvider>
        <BrowserRouter>
          <Layout>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/find-business" element={<FindBusinessPage />} />
                <Route path="/market-analysis" element={<MarketAnalysisPage />} />
                <Route path="/feasibility" element={<FeasibilityPage />} />
                <Route path="/loan-assistant" element={<LoanAssistantPage />} />
                <Route path="/repayment" element={<RepaymentPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/reports/:id" element={<ReportsPage />} />
                <Route path="/assistant" element={<AssistantPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="*" element={<HomePage />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </VoiceProvider>
    </AppProvider>
  );
};

export default App;
