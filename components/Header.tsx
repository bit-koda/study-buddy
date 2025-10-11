import React, { useState, useEffect } from 'react';
import type { FirebaseUser, Notification } from '../types';
import { db } from '../firebaseConfig';
import { markAllNotificationsAsRead } from '../utils/notificationUtils';

interface HeaderProps {
  title: string;
  user: FirebaseUser;
  onLogout: () => void;
  onMenuClick: () => void;
  userStreak?: number;
  userLevel?: number;
  onNotificationAction?: (type: string, data: any) => void;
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

const NotificationIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
  </svg>
);


const Header: React.FC<HeaderProps> = ({ 
  title, 
  user, 
  onLogout, 
  onMenuClick, 
  userStreak = 0, 
  userLevel = 1,
  onNotificationAction 
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  
  useEffect(() => {
    if (!user || !user.uid) {
      console.log('[Header] No user, skipping notification listener');
      return;
    }
    
    console.log('[Header] Setting up notification listener for user:', user.uid);
    
    const unsubscribe = db
      .collection("notifications")
      .where("receiverId", "==", user.uid)
      .onSnapshot(
        (snapshot) => {
          console.log('[Header] Received', snapshot.docs.length, 'notifications');
          const list = snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              type: data.type || 'system',
              message: data.message || '',
              receiverId: data.receiverId || '',
              read: data.read || false,
              timestamp: data.timestamp,
              title: data.title,
              senderId: data.senderId,
              senderName: data.senderName,
              senderAvatar: data.senderAvatar,
              chatId: data.chatId,
              groupId: data.groupId,
              actionType: data.actionType
            } as Notification;
          });
          
          // Sort client-side by timestamp (newest first)
          list.sort((a, b) => {
            const aTime = a.timestamp?.toDate?.() || new Date(0);
            const bTime = b.timestamp?.toDate?.() || new Date(0);
            return bTime.getTime() - aTime.getTime();
          });
          
          setNotifications(list);
          const unread = list.filter((n) => !n.read).length;
          setUnreadCount(unread);
          console.log('[Header] Notifications updated:', list.length, 'total,', unread, 'unread');
        },
        (error) => {
          console.error('[Header] Error in notification listener:', error);
        }
      );
      
    return () => {
      console.log('[Header] Cleaning up notification listener');
      unsubscribe();
    };
  }, [user]);
  
  const markAsRead = async (id: string) => {
    try {
      console.log('[Header] Marking notification as read:', id);
      await db.collection("notifications").doc(id).update({ read: true });
      console.log('[Header] Notification marked as read successfully');
    } catch (error) {
      console.error('[Header] Error marking notification as read:', error);
    }
  };
  
  const markAllAsRead = async () => {
    if (!user || !user.uid) return;
    
    const success = await markAllNotificationsAsRead(user.uid);
    if (success) {
      setUnreadCount(0);
    }
  };
  
  const handleNotificationClick = async (notification: Notification) => {
    console.log('[Header] Notification clicked:', notification.type, notification.id);
    await markAsRead(notification.id);
    
    // Handle different notification types
    if (notification.type === 'message' && notification.senderId && onNotificationAction) {
      console.log('[Header] Opening chat with user:', notification.senderId);
      onNotificationAction('chat', { userId: notification.senderId });
    } else if (notification.type === 'system' && notification.groupId && onNotificationAction) {
      console.log('[Header] Opening group:', notification.groupId);
      onNotificationAction('group', { groupId: notification.groupId });
    } else if (notification.chatId && onNotificationAction) {
      console.log('[Header] Opening chat:', notification.chatId);
      onNotificationAction('chat', { chatId: notification.chatId });
    }
    
    // Close notification panel
    setShowNotifications(false);
  };

  return (
    <header className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200 flex-shrink-0">
      <div className="flex items-center">
         <button onClick={onMenuClick} className="lg:hidden mr-4 text-slate-500">
            <MenuIcon />
         </button>
        <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      </div>
      <div className="flex items-center">
        {/* Streak & Level Indicators */}
        <div className="hidden md:flex items-center mr-4 space-x-3">
          <div className="flex items-center bg-orange-50 px-2 py-1 rounded-md">
            <span className="text-orange-500 mr-1">🔥</span>
            <span className="text-xs font-semibold text-orange-600">{userStreak} day streak</span>
          </div>
          <div className="flex items-center bg-yellow-50 px-2 py-1 rounded-md">
            <span className="text-yellow-500 mr-1">⭐</span>
            <span className="text-xs font-semibold text-yellow-600">Level {userLevel}</span>
          </div>
        </div>
        
        {/* Notification Bell */}
        <div className="relative mr-4">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-slate-500 hover:text-indigo-600 transition-colors"
            aria-label="Notifications"
          >
            <NotificationIcon />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold h-5 w-5 flex items-center justify-center rounded-full">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          
          {/* Notification Panel */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white border rounded-lg shadow-lg p-4 z-50">
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-semibold text-slate-900">Notifications</h4>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-500 py-2 text-center">No notifications</p>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={`p-2 rounded mb-2 cursor-pointer transition-colors ${
                        notification.read ? 'bg-slate-50' : 'bg-indigo-50'
                      } hover:bg-slate-100`}
                    >
                      <div className="flex items-start">
                        {notification.senderAvatar && (
                          <img 
                            src={notification.senderAvatar} 
                            alt="Sender" 
                            className="w-8 h-8 rounded-full mr-2 object-cover"
                          />
                        )}
                        <div className="flex-1">
                          <p className="font-medium text-sm text-slate-900">{notification.title || (notification.senderName ? `${notification.senderName}` : 'Notification')}</p>
                          <p className="text-xs text-slate-700 mt-1">{notification.message}</p>
                          <p className="text-xs text-slate-500 mt-1">
                            {notification.timestamp?.toDate?.().toLocaleString?.() || ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
        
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