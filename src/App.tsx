import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DataProvider } from './hooks/useData';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { PolicyRadarPage } from './pages/PolicyRadarPage';
import { TechRadarPage } from './pages/TechRadarPage';
import { IndustryChainPage } from './pages/IndustryChainPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { MarketCapitalPage } from './pages/MarketCapitalPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { SystemHistoryPage } from './pages/SystemHistoryPage';

export const App: React.FC = () => {
  return (
    <DataProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/policies" element={<PolicyRadarPage />} />
            <Route path="/tech" element={<TechRadarPage />} />
            <Route path="/chain" element={<IndustryChainPage />} />
            <Route path="/chain-leaders" element={<CompaniesPage role="chain_leader" />} />
            <Route path="/supporting" element={<CompaniesPage role="supporting" />} />
            <Route path="/market" element={<MarketCapitalPage />} />
            <Route path="/channels" element={<ChannelsPage />} />
            <Route path="/opportunities" element={<OpportunitiesPage />} />
            <Route path="/system" element={<SystemHistoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </DataProvider>
  );
};

export default App;
