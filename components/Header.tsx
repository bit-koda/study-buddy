import React from 'react';
import type { FirebaseUser } from '../types';

interface HeaderProps {
  title: string;
  user: FirebaseUser;
  onLogout: () => void;
  onMenuClick: () => void;
}

const MenuIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
    </svg>
);

const LogoutIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
);


const Header: React.FC<HeaderProps> = ({ title, user, onLogout, onMenuClick }) => {
  return (
    <header className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200 flex-shrink-0">
      <div className="flex items-center">
         <button onClick={onMenuClick} className="lg:hidden mr-4 text-slate-500">
            <MenuIcon />
         </button>
        <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      </div>
      <div className="flex items-center">
        <div className="relative">
          <button className="flex items-center space-x-2">
            <img className="h-8 w-8 rounded-full object-cover" src={user.photoURL || `https://picsum.photos/seed/${user.uid}/200/200`} alt="User avatar" />
            <span className="hidden sm:inline text-sm font-medium text-slate-700">{user.displayName || user.email}</span>
          </button>
        </div>
        <button
          onClick={onLogout}
          className="ml-4 flex items-center text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <LogoutIcon />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Header;