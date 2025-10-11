
import React, { useState, useEffect } from 'react';
// Fix: Remove v9 signOut import.
import { auth, db } from '../firebaseConfig';
import type { FirebaseUser, UserProfile } from '../types';
import Resources from './Resources';
import Sidebar from './Sidebar';
import Header from './Header';
import AiAssistant from './AiAssistant';
import PartnerFinder from './PartnerFinder';
import Settings from './Settings';
import Groups from './Groups';
import GroupChat from './GroupChat'; // Import the new component
import Leaderboard from './Leaderboard';
import StudyProgressReport from './StudyProgressReport';
import HeatMapCalendar from './HeatMapCalendar';
import Badges from './Badges';
import StudyChallenges from './StudyChallenges';
import OfflineMode from './OfflineMode';
import AchievementShowcase from './AchievementShowcase';

interface DashboardProps {
  user: FirebaseUser;
}

type View = 'assistant' | 'partners' | 'groups' | 'settings' | 'leaderboard' | 'resources' | 'report' | 'heatmap' | 'badges' | 'challenges' | 'offline' | 'showcase';

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const [currentView, setCurrentView] = useState<View>('report');
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<Partial<UserProfile>>({});
  
  // Fetch user profile data for header display
  useEffect(() => {
    if (!user || !user.uid) return;
    
    const fetchUserProfile = async () => {
      try {
        // Debug: Log auth state and token before fetching user profile.
        const currentUser = auth.currentUser;
        if (currentUser) {
          try {
            const token = await currentUser.getIdToken();
            // eslint-disable-next-line no-console
            console.info('[Dashboard] fetchUserProfile: authenticated', { uid: currentUser.uid, email: currentUser.email });
            // eslint-disable-next-line no-console
            console.debug('[Dashboard] currentIdToken (truncated):', token?.slice(0, 80) + '...');
          } catch (e) {
            // eslint-disable-next-line no-console
            console.warn('[Dashboard] fetchUserProfile: failed to get ID token', e);
          }
        } else {
          // eslint-disable-next-line no-console
          console.warn('[Dashboard] fetchUserProfile: NO authenticated user (auth.currentUser is null)');
        }

        const docRef = db.collection('users').doc(user.uid);
        const docSnap = await docRef.get();
        if (docSnap.exists) {
          setUserProfile(docSnap.data() as UserProfile);
        }
      } catch (error) {
        console.error('Error fetching user profile:', error);
      }
    };
    
    fetchUserProfile();
    
    // Set up real-time listener for updates to user profile
    // Debug: Log auth state and token before attaching listener.
    (async () => {
      const currentUser = auth.currentUser;
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          // eslint-disable-next-line no-console
          console.info('[Dashboard] onSnapshot (profile): attaching listener as authenticated user', { uid: currentUser.uid });
          // eslint-disable-next-line no-console
          console.debug('[Dashboard] currentIdToken (truncated):', token?.slice(0, 80) + '...');
        } catch (e) {
          // eslint-disable-next-line no-console
          console.warn('[Dashboard] onSnapshot (profile): failed to get ID token', e);
        }
      } else {
        // eslint-disable-next-line no-console
        console.warn('[Dashboard] onSnapshot (profile): NO authenticated user (auth.currentUser is null)');
      }
    })();

    const unsubscribe = db.collection('users').doc(user.uid)
      .onSnapshot((doc) => {
        if (doc.exists) {
          setUserProfile(doc.data() as UserProfile);
        }
      }, (error) => {
        console.error('Error listening to profile changes:', error);
      });
      
    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    try {
      // Fix: Use v8-style signOut method.
      await auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };
  
  const handleNotificationAction = (type: string, data: any) => {
    // Handle different notification actions
    switch (type) {
      case 'chat':
        // Open chat with a user
        setCurrentView('partners');
        break;
      case 'group':
        // Open group chat
        if (data.groupId) {
          setCurrentView('groups');
          setSelectedGroupId(data.groupId);
        }
        break;
      default:
        break;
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
      case 'resources':
        return <Resources user={user} />;
      case 'settings':
        return <Settings user={user} />;
      case 'leaderboard':
        return <Leaderboard />;
      case 'report':
        return <StudyProgressReport userId={user.uid} onNavigate={(view) => setCurrentView(view as any)} />;
      case 'heatmap':
        return <HeatMapCalendar userId={user.uid} />;
      case 'badges':
        return <Badges userId={user.uid} />;
      case 'challenges':
        return <StudyChallenges userId={user.uid} userName={userProfile.name || user.email || 'User'} />;
      case 'offline':
        return <OfflineMode userId={user.uid} />;
      case 'showcase':
        return <AchievementShowcase userId={user.uid} />;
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
      case 'resources': return 'Study Resources';
      case 'settings': return 'Settings';
      case 'leaderboard': return 'Study Leaderboard';
      case 'report': return 'Study Progress Report';
      case 'heatmap': return 'Study Activity';
      case 'badges': return 'Badges & Achievements';
      case 'challenges': return 'Study Challenges';
      case 'offline': return 'Offline Mode';
      case 'showcase': return 'Achievement Showcase';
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
          userStreak={userProfile.streak}
          userLevel={userProfile.level}
          onLogout={handleLogout}
          onMenuClick={() => setSidebarOpen(true)}
          onNotificationAction={handleNotificationAction}
        />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8">
          {renderView()}
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
