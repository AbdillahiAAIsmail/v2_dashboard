import { useState } from 'react';
import { useAuth } from '../auth';
import InventoryV3 from './InventoryV3';
import Jobs from './Jobs';
import Logging from './Logging';
import Agents from './Agents';
import Clients from './Clients';
import Suppliers from './Suppliers';
import Sites from './Sites';

const tabs = [
  { id: 'jobs', label: 'Jobs' },
  { id: 'logging', label: 'Logging' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'clients', label: 'Clients' },
  { id: 'suppliers', label: 'Suppliers' },
  { id: 'agents', label: 'Agents' },
  { id: 'sites', label: 'Sites' },
];

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('jobs');
  const [navigationTarget, setNavigationTarget] = useState(null);

  const navigateTo = (tab, target) => {
    setNavigationTarget(target);
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-gray-950 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[400px] bg-blue-600/5 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 right-1/4 w-[400px] h-[400px] bg-purple-600/4 rounded-full blur-[100px]" />
      </div>

      <header className="relative z-10 border-b border-white/5 bg-gray-900/40 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center">
                <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              </div>
              <span className="text-white font-semibold text-sm">FOAI</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-gray-400 text-sm hidden sm:inline">Welcome, {user?.username}</span>
              <button onClick={logout} className="text-sm text-gray-400 hover:text-white px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-white/20 transition-all cursor-pointer">Sign Out</button>
            </div>
          </div>

          <div className="flex gap-1 -mb-px overflow-x-auto scrollbar-hide">
            {tabs.map((tab) => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-all cursor-pointer whitespace-nowrap active:scale-95 ${activeTab === tab.id ? 'text-white bg-white/5 border border-white/10 border-b-transparent' : 'text-gray-500 hover:text-gray-300 border border-transparent'}`}
              >{tab.label}</button>
            ))}
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'jobs' && <Jobs onNavigate={navigateTo} />}
        {activeTab === 'logging' && <Logging navigationTarget={navigationTarget} onNavigationHandled={() => setNavigationTarget(null)} onNavigate={navigateTo} />}
        {activeTab === 'inventory' && <InventoryV3 onNavigate={navigateTo} />}
        {activeTab === 'clients' && <Clients />}
        {activeTab === 'suppliers' && <Suppliers />}
        {activeTab === 'agents' && <Agents />}
        {activeTab === 'sites' && <Sites />}
      </main>
    </div>
  );
}
