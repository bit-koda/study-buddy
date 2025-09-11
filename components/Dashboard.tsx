import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import type { FirebaseUser } from '../types';
import Sidebar from './Sidebar';
import Header from './Header';
import AiAssistant from './AiAssistant';
import PartnerFinder from './PartnerFinder';
import Settings from './Settings';
import Groups from './Groups';

interface DashboardProps {
  user: FirebaseUser;
}

type View = 'assistant' | 'partners' | 'groups' | 'settings';

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const [currentView, setCurrentView] = useState<View>('assistant');
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const renderView = () => {
    switch (currentView) {
      case 'assistant':
        return <AiAssistant user={user} />;
      case 'partners':
        return <PartnerFinder user={user} />;
      case 'groups':
        return <Groups user={user} />;
      case 'settings':
        return <Settings user={user} />;
      default:
        return <AiAssistant user={user} />;
    }
  };
  
  const getTitle = () => {
    switch (currentView) {
      case 'assistant': return 'AI Assistant';
      case 'partners': return 'Partner Finder';
      case 'groups': return 'Study Groups';
      case 'settings': return 'Settings';
      default: return 'Dashboard';
    }
  };

  return (
    <div className="flex h-screen bg-slate-100 text-slate-800">
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        isOpen={isSidebarOpen}
        setIsOpen={setSidebarOpen}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header
          title={getTitle()}
          user={user}
          onLogout={handleLogout}
          onMenuClick={() => setSidebarOpen(true)}
        />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8">
          {renderView()}
        </main>
      </div>
    </div>
  );
};

export default Dashboard;