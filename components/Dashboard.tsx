
import React, { useState } from 'react';
// Fix: Remove v9 signOut import.
import { auth } from '../firebaseConfig';
import type { FirebaseUser } from '../types';
import Sidebar from './Sidebar';
import Header from './Header';
import AiAssistant from './AiAssistant';
import PartnerFinder from './PartnerFinder';
import Settings from './Settings';
import Groups from './Groups';
import GroupChat from './GroupChat'; // Import the new component

interface DashboardProps {
  user: FirebaseUser;
}

type View = 'assistant' | 'partners' | 'groups' | 'settings';

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const [currentView, setCurrentView] = useState<View>('assistant');
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const handleLogout = async () => {
    try {
      // Fix: Use v8-style signOut method.
      await auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const renderView = () => {
    if (currentView === 'groups' && selectedGroupId) {
      return <GroupChat groupId={selectedGroupId} user={user} onBack={() => setSelectedGroupId(null)} />;
    }
    
    switch (currentView) {
      case 'assistant':
        return <AiAssistant user={user} />;
      case 'partners':
        return <PartnerFinder user={user} />;
      case 'groups':
        return <Groups user={user} onGroupSelect={setSelectedGroupId} />;
      case 'settings':
        return <Settings user={user} />;
      default:
        return <AiAssistant user={user} />;
    }
  };
  
  const getTitle = () => {
    if (currentView === 'groups' && selectedGroupId) {
        return 'Group Chat';
    }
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
        setCurrentView={(view) => {
            setCurrentView(view);
            setSelectedGroupId(null); // Reset group selection when changing main view
        }}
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
