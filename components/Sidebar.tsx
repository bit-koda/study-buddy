import React, { ReactElement } from 'react';

type View = 'assistant' | 'partners' | 'groups' | 'resources' | 'settings' | 'leaderboard' | 'report' | 'heatmap' | 'badges' | 'challenges' | 'offline' | 'showcase';

interface SidebarProps {
  currentView: View;
  setCurrentView: (view: View) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

const NavItem: React.FC<{
  view: View;
  currentView: View;
  setCurrentView: (view: View) => void;
  setIsOpen: (isOpen: boolean) => void;
  icon: ReactElement;
  label: string;
}> = ({ view, currentView, setCurrentView, setIsOpen, icon, label }) => {
  const isActive = currentView === view;
  const baseClasses = 'flex items-center px-4 py-2.5 text-sm font-medium rounded-lg transition-colors w-full';
  const activeClasses = 'bg-indigo-100 text-indigo-700';
  const inactiveClasses = 'text-slate-600 hover:bg-slate-200';

  return (
    <button
      onClick={() => {
        setCurrentView(view);
        setIsOpen(false);
      }}
      className={`${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
    >
      {React.cloneElement(icon, { className: "h-5 w-5 mr-3"})}
      {label}
    </button>
  );
};

const GraduationCapIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={`h-8 w-8 text-indigo-500 ${className}`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M21.513 6.941L12.52 2.215a1.002 1.002 0 00-1.04 0l-8.992 4.726A1 1 0 002 7.85v4.445a1 1 0 00.5.866l8.513 4.914a2.5 2.5 0 002.474 0l8.513-4.914a1 1 0 00.5-.866V7.85a1 1 0 00-.487-.909zm-9.513 12.332L3 14.49v-4.322l9 4.73v4.575zm0-5.727L4.858 9.274l7.142-3.75 7.142 3.75-8.142 4.273zM21 14.49l-8 4.783v-4.575l9-4.73v4.322z" />
    </svg>
);
const AssistantIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM5 9a1 1 0 00-1 1v1a1 1 0 102 0v-1a1 1 0 00-1-1zm5 0a1 1 0 00-1 1v1a1 1 0 102 0v-1a1 1 0 00-1-1zm4 1a1 1 0 100-2 1 1 0 000 2zM6.343 14.343a.5.5 0 01.707 0L10 17.293l2.95-2.95a.5.5 0 01.707.707l-3.303 3.303a.5.5 0 01-.707 0l-3.303-3.303a.5.5 0 010-.707z" clipRule="evenodd" />
    </svg>
);
const PartnersIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
        <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
    </svg>
);
const GroupsIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.653-.124-1.282-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.653.124-1.282.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
);
const SettingsIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
    </svg>
);

const LeaderboardIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
        <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
    </svg>
);

const ReportIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
    </svg>
);

const HeatMapIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
);

const BadgesIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
    </svg>
);

const ChallengesIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const OfflineIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
    </svg>
);

const ShowcaseIcon = ({className = ""}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
);

const Sidebar: React.FC<SidebarProps> = ({ currentView, setCurrentView, isOpen, setIsOpen }) => {
  return (
    <>
      <div className={`fixed inset-0 backdrop-blur-sm bg-white/30 z-30 lg:hidden transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsOpen(false)}></div>
      <aside className={`fixed lg:relative inset-y-0 left-0 w-64 bg-white border-r border-slate-200 z-40 transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 ease-in-out`}>
        <div className="flex items-center justify-center h-16 border-b border-slate-200 flex-shrink-0 px-4">
            <GraduationCapIcon />
            <span className="ml-2 text-xl font-bold text-slate-800">Study Buddy</span>
        </div>
              {/* Navigation Links */}
      <nav className="px-4 mt-6 space-y-1">
        <NavItem view="report" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<ReportIcon />} label="Progress Report" />
        <NavItem view="heatmap" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<HeatMapIcon />} label="Study Activity" />
        <NavItem view="badges" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<BadgesIcon />} label="Badges" />
        <NavItem view="challenges" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<ChallengesIcon />} label="Challenges" />
        <NavItem view="showcase" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<ShowcaseIcon />} label="Achievements" />
        <NavItem view="offline" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<OfflineIcon />} label="Offline Mode" />
        <NavItem view="assistant" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<AssistantIcon />} label="AI Assistant" />
        <NavItem view="partners" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<PartnersIcon />} label="Partner Finder" />
        <NavItem view="groups" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<GroupsIcon />} label="Study Groups" />
        <NavItem view="resources" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={
          <svg xmlns="http://www.w3.org/2000/svg" className="" viewBox="0 0 20 20" fill="currentColor">
            <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
          </svg>
        } label="Resources" />
        <NavItem view="leaderboard" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<LeaderboardIcon />} label="Leaderboard" />
        <NavItem view="settings" currentView={currentView} setCurrentView={setCurrentView} setIsOpen={setIsOpen} icon={<SettingsIcon />} label="Settings" />
      </nav>
      </aside>
    </>
  );
};

export default Sidebar;