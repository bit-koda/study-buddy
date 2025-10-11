"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import "firebase/compat/auth";
import { auth, db } from "../firebaseConfig";
import { createNotification } from "../utils/notificationUtils";

type User = {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  studyStyle?: string;
  studyTime?: string;
  subject?: string;
  subjectStrength?: string;
  description?: string;
  // Study tracking fields
  studySessions?: number;
  totalStudyHours?: number;
  lastStudyDate?: any;
  streak?: number;
  level?: number;
};

type Notification = {
  id: string;
  type: "message" | "system";
  title?: string;
  message: string;
  receiverId: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  timestamp: any;
  read: boolean;
  chatId?: string;
};

type Message = {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: any;
};

export default function PartnerFinder() {
  const [users, setUsers] = useState<User[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showStudyTracker, setShowStudyTracker] = useState(false);
  const [studyDuration, setStudyDuration] = useState(60); // Default study session duration in minutes
  const [showProfile, setShowProfile] = useState(false);
  const [profileUser, setProfileUser] = useState<User | null>(null);

  // Chat modal
  const [showChat, setShowChat] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  // Auto study session detection
  const [isStudying, setIsStudying] = useState(false);
  const [studyStartTime, setStudyStartTime] = useState<Date | null>(null);
  const [activityCount, setActivityCount] = useState(0);
  const [showStudyPrompt, setShowStudyPrompt] = useState(false);
  const [detectedStudyMinutes, setDetectedStudyMinutes] = useState(0);

  const currentUser = firebase.auth().currentUser;
  const currentUserId = currentUser?.uid || "";
  const currentUserName = currentUser?.displayName || "Anonymous";

  // 🔹 Real-time users
  useEffect(() => {
    const unsubscribe = db.collection("users").onSnapshot((snapshot) => {
      const list = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as User),
      }));
      setUsers(list);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 🔹 Real-time notifications
  useEffect(() => {
    if (!currentUserId) return;

    const unsubscribe = db
      .collection("notifications")
      .where("receiverId", "==", currentUserId)
      .onSnapshot((snapshot) => {
        const list = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Notification),
        }));
        
        // Sort client-side instead of using orderBy to avoid Firestore index requirement
        list.sort((a, b) => {
          const aTime = a.timestamp?.toDate?.() || new Date();
          const bTime = b.timestamp?.toDate?.() || new Date();
          return bTime.getTime() - aTime.getTime(); // Descending order
        });
        
        setNotifications(list);
        setUnreadCount(list.filter((n) => !n.read).length);
      });

    return () => unsubscribe();
  }, [currentUserId]);

  // 🎯 Auto Study Session Detection
  useEffect(() => {
    let activityTimer: NodeJS.Timeout;
    let checkTimer: NodeJS.Timeout;

    const trackActivity = () => {
      setActivityCount(prev => prev + 1);
      
      // If user is active and not currently in a study session, start tracking
      if (!isStudying && activityCount > 5) {
        setIsStudying(true);
        setStudyStartTime(new Date());
        console.log("📚 Study session detected - tracking started");
      }

      // Reset activity timer
      clearTimeout(activityTimer);
      activityTimer = setTimeout(() => {
        // No activity for 5 minutes - consider study session ended
        if (isStudying && studyStartTime) {
          const studyMinutes = Math.floor((new Date().getTime() - studyStartTime.getTime()) / 60000);
          
          // Only log if session was at least 10 minutes
          if (studyMinutes >= 10) {
            setDetectedStudyMinutes(studyMinutes);
            setShowStudyPrompt(true);
          }
          
          setIsStudying(false);
          setStudyStartTime(null);
          setActivityCount(0);
          console.log(`⏹️ Study session ended - ${studyMinutes} minutes detected`);
        }
      }, 5 * 60 * 1000); // 5 minutes of inactivity
    };

    // Check for ongoing study session every minute
    checkTimer = setInterval(() => {
      if (isStudying && studyStartTime) {
        const studyMinutes = Math.floor((new Date().getTime() - studyStartTime.getTime()) / 60000);
        console.log(`⏱️ Ongoing study session: ${studyMinutes} minutes`);
      }
    }, 60000);

    // Track user interactions
    const events = ['click', 'keydown', 'scroll', 'mousemove'];
    events.forEach(event => {
      window.addEventListener(event, trackActivity);
    });

    return () => {
      clearTimeout(activityTimer);
      clearInterval(checkTimer);
      events.forEach(event => {
        window.removeEventListener(event, trackActivity);
      });
    };
  }, [isStudying, studyStartTime, activityCount]);

  // Auto-save study session on page unload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isStudying && studyStartTime) {
        const studyMinutes = Math.floor((new Date().getTime() - studyStartTime.getTime()) / 60000);
        
        if (studyMinutes >= 10) {
          // Attempt to log the session
          autoLogStudySession(studyMinutes);
          
          // Show browser warning
          e.preventDefault();
          e.returnValue = '';
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isStudying, studyStartTime]);

  // 🔖 Mark as Read
  const markAsRead = async (id: string) => {
    await db.collection("notifications").doc(id).update({ read: true });
  };

  const markAllAsRead = async () => {
    const batch = db.batch();
    notifications.forEach((n) => {
      if (!n.read) {
        batch.update(db.collection("notifications").doc(n.id), { read: true });
      }
    });
    await batch.commit();
    setUnreadCount(0);
  };

  // 🔹 Chat open/close
  const openChat = (user: User) => {
    setSelectedUser(user);
    setShowChat(true);

    const chatId = [currentUserId, user.id].sort().join("_");
    const q = db
      .collection("chats")
      .doc(chatId)
      .collection("messages");

    return q.onSnapshot((snap) => {
      const list = snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Message),
      }));
      
      // Sort client-side instead of using orderBy to avoid Firestore index requirement
      list.sort((a, b) => {
        const aTime = a.timestamp?.toDate?.() || new Date();
        const bTime = b.timestamp?.toDate?.() || new Date();
        return aTime.getTime() - bTime.getTime(); // Ascending order for chat
      });
      
      setMessages(list);
    });
  };

  const closeChat = () => {
    setShowChat(false);
    setSelectedUser(null);
    setMessages([]);
  };

  // View detailed user profile
  const viewProfile = (user: User) => {
    setProfileUser(user);
    setShowProfile(true);
  };

  const closeProfile = () => {
    setShowProfile(false);
    setProfileUser(null);
  };

  // 📨 Send Message
  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedUser || sendingMessage) return;
    setSendingMessage(true);

    try {
      const chatId = [currentUserId, selectedUser.id].sort().join("_");
      const msg = {
        text: newMessage.trim(),
        senderId: currentUserId,
        senderName: currentUserName,
        receiverId: selectedUser.id,
        receiverName: selectedUser.name,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      };

      await db.collection("chats").doc(chatId).collection("messages").add(msg);

      // Create receiver notification
      await createNotification({
        type: "message",
        title: `New message from ${currentUserName}`,
        message: msg.text.length > 100 ? msg.text.slice(0, 100) + "…" : msg.text,
        receiverId: selectedUser.id,
        senderId: currentUserId,
        senderName: currentUserName,
        senderAvatar: currentUser?.photoURL || null,
        chatId
      });

      setNewMessage("");
    } catch (err) {
      console.error("❌ sendMessage error:", err);
    } finally {
      setSendingMessage(false);
    }
  };

  // 🔔 Notification Click → Open Chat
  const handleNotificationClick = async (n: Notification) => {
    if (n.senderId) {
      const doc = await db.collection("users").doc(n.senderId).get();
      const data = doc.exists ? (doc.data() as User) : null;
      const user: User = {
        id: n.senderId,
        name: n.senderName || data?.name || "Unknown",
        avatar: n.senderAvatar || data?.avatar,
      };
      openChat(user);
    }
    await markAsRead(n.id);
    setShowNotifications(false);
  };

  // Log a study session
  const logStudySession = async (duration?: number) => {
    const minutes = duration || studyDuration;
    
    if (!currentUserId) {
      alert("Please log in to track your study sessions");
      setShowStudyTracker(false);
      return;
    }
    
    try {
      // Get current user data
      const userRef = db.collection("users").doc(currentUserId);
      const userDoc = await userRef.get();
      const userData = userDoc.data() as User || {} as User;
      
      // Calculate streak
      const lastStudy = userData.lastStudyDate?.toDate?.() || new Date(0);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      
      // If last study was yesterday, increase streak; if before yesterday, reset to 1
      const isSameDay = (d1: Date, d2: Date) => 
        d1.getFullYear() === d2.getFullYear() && 
        d1.getMonth() === d2.getMonth() && 
        d1.getDate() === d2.getDate();
      
      let newStreak = 1; // Default is 1 for the current session
      if (isSameDay(lastStudy, yesterday)) {
        // Studied yesterday, increase streak
        newStreak = (userData.streak || 0) + 1;
      } else if (isSameDay(lastStudy, today)) {
        // Already studied today, keep streak
        newStreak = userData.streak || 1;
      }
      
      // Calculate level based on total study hours
      const hoursToAdd = minutes / 60;
      const totalHours = (userData.totalStudyHours || 0) + hoursToAdd;
      const newLevel = Math.floor(Math.sqrt(totalHours) + 1); // Simple level formula: sqrt(hours) + 1
      
      // Update user study data
      await userRef.update({
        studySessions: firebase.firestore.FieldValue.increment(1),
        totalStudyHours: totalHours,
        lastStudyDate: firebase.firestore.Timestamp.now(),
        streak: newStreak,
        level: newLevel
      });
      
      // Add entry to study sessions collection
      await db.collection("studySessions").add({
        userId: currentUserId,
        duration: minutes,
        subject: userData.subject || userData.subjectStrength || "General Study",
        timestamp: firebase.firestore.Timestamp.now(),
        notes: `Study session on ${new Date().toLocaleDateString()}`,
        autoDetected: duration ? true : false
      });
      
      // Create a notification for the achievement
      if (newLevel > (userData.level || 0)) {
        await createNotification({
          type: "achievement",
          title: "Level Up!",
          message: `Congratulations! You've reached study level ${newLevel}.`,
          receiverId: currentUserId
        });
      }
      
      if (newStreak > (userData.streak || 0) && newStreak >= 3) {
        await createNotification({
          type: "achievement",
          title: "Study Streak!",
          message: `Amazing! You've maintained a ${newStreak}-day study streak.`,
          receiverId: currentUserId
        });
      }
      
      setShowStudyTracker(false);
      
      return true;
    } catch (err) {
      console.error("❌ Error logging study session:", err);
      return false;
    }
  };

  // Auto-log study session (called by detection system)
  const autoLogStudySession = async (minutes: number) => {
    const success = await logStudySession(minutes);
    if (success) {
      console.log(`✅ Auto-logged study session: ${minutes} minutes`);
    }
  };

  // Handle study prompt response
  const handleStudyPromptAccept = async () => {
    const success = await logStudySession(detectedStudyMinutes);
    if (success) {
      alert(`Study session of ${detectedStudyMinutes} minutes logged successfully!`);
    } else {
      alert("There was an error logging your study session. Please try again.");
    }
    setShowStudyPrompt(false);
    setDetectedStudyMinutes(0);
  };

  const handleStudyPromptDecline = () => {
    setShowStudyPrompt(false);
    setDetectedStudyMinutes(0);
  };

  const filteredUsers =
    filter === "All" 
      ? users.filter((u) => u.id !== currentUserId)
      : users.filter((u) => {
          const userSubject = u.subjectStrength || u.subject;
          return userSubject === filter && u.id !== currentUserId;
        });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Partner Finder</h1>

        {/* 🔔 Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 bg-gray-200 rounded-full"
          >
            🔔
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs px-1 rounded-full">
                {unreadCount}
              </span>
            )}
          </button>
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white border rounded-lg shadow-lg p-4 z-10">
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-bold">Notifications</h4>
                <button
                  onClick={markAllAsRead}
                  className="text-sm text-blue-500 hover:underline"
                >
                  Mark all as read
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-gray-500">No notifications</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`p-2 rounded cursor-pointer mb-1 ${
                      n.read ? "bg-gray-50" : "bg-blue-50"
                    }`}
                  >
                    <p className="font-semibold">{n.title}</p>
                    <p className="text-sm">{n.message}</p>
                    <span className="text-xs text-gray-400">
                      {n.timestamp?.toDate?.().toLocaleString?.() || ""}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-3 mb-4">
        {["All", "STEM", "Humanities", "Arts", "Languages"].map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-4 py-2 rounded-lg ${
              filter === cat ? "bg-blue-500 text-white" : "bg-gray-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Users */}
      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="p-4 border rounded-lg shadow hover:shadow-md transition"
            >
              <div className="flex items-start">
                <div className="relative">
                  <img
                    src={u.avatar || `https://ui-avatars.com/api/?name=${u.name}`}
                    className="w-16 h-16 rounded-full mb-2"
                  />
                  {u.level && (
                    <span className="absolute -bottom-1 -right-1 bg-yellow-500 text-white text-xs font-bold rounded-full h-6 w-6 flex items-center justify-center border-2 border-white">
                      {u.level}
                    </span>
                  )}
                </div>
                <div className="ml-3 flex-1">
                  <h3 className="text-lg font-bold">{u.name}</h3>
                  <p className="text-sm text-gray-500">
                    {u.subject || u.subjectStrength}
                  </p>
                  {u.studySessions && (
                    <div className="flex items-center mt-1 text-xs text-gray-500">
                      <span className="mr-2">📚 {u.studySessions} sessions</span>
                      {u.streak && u.streak > 1 && (
                        <span className="flex items-center text-orange-500">
                          🔥 {u.streak} day streak
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex mt-3 gap-2">
                <button
                  onClick={() => viewProfile(u)}
                  className="px-3 py-1 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 flex-1 text-sm"
                >
                  📊 Profile
                </button>
                <button
                  onClick={() => openChat(u)}
                  className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 flex-1 text-sm"
                >
                  💬 Chat
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Study Tracker Button */}
      <div className="fixed bottom-6 right-6">
        <button
          onClick={() => setShowStudyTracker(true)}
          className="bg-green-600 hover:bg-green-700 text-white rounded-full p-4 shadow-lg flex items-center justify-center"
        >
          <span className="text-2xl">📚</span>
        </button>
      </div>

      {/* Study Tracker Modal */}
      {showStudyTracker && (
        <div className="fixed inset-0 flex items-center justify-center backdrop-blur-sm bg-white/30 z-20">
          <div className="bg-white/95 backdrop-blur-md w-96 rounded-2xl shadow-2xl p-6 border border-white/50">
            <h3 className="text-xl font-bold mb-4">Log Study Session</h3>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Study Duration (minutes)
              </label>
              <div className="flex items-center">
                <button 
                  onClick={() => setStudyDuration(Math.max(15, studyDuration - 15))}
                  className="bg-gray-200 px-3 py-2 rounded-l-lg"
                >
                  -
                </button>
                <input
                  type="number"
                  value={studyDuration}
                  onChange={(e) => setStudyDuration(parseInt(e.target.value) || 30)}
                  className="flex-1 text-center border-t border-b py-2"
                  min="15"
                  step="15"
                />
                <button 
                  onClick={() => setStudyDuration(studyDuration + 15)}
                  className="bg-gray-200 px-3 py-2 rounded-r-lg"
                >
                  +
                </button>
              </div>
            </div>
            
            <div className="flex justify-between">
              <button
                onClick={() => setShowStudyTracker(false)}
                className="px-4 py-2 border rounded text-gray-600 hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={() => logStudySession()}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Log Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🎯 Auto-Detected Study Session Prompt */}
      {showStudyPrompt && (
        <div className="fixed inset-0 flex items-center justify-center backdrop-blur-sm bg-white/30 z-30">
          <div className="bg-white/95 backdrop-blur-md w-96 rounded-2xl shadow-2xl p-6 border border-white/50">
            <div className="text-center mb-4">
              <span className="text-4xl">📚</span>
              <h3 className="text-xl font-bold mt-2">Study Session Detected!</h3>
            </div>
            
            <p className="text-gray-600 mb-4 text-center">
              We detected you've been actively studying for <span className="font-bold text-green-600">{detectedStudyMinutes} minutes</span>.
              Would you like to log this session?
            </p>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
              <p className="text-sm text-blue-800">
                ✨ Logging this session will:
              </p>
              <ul className="text-sm text-blue-700 mt-2 space-y-1">
                <li>• Update your study statistics</li>
                <li>• Maintain your study streak</li>
                <li>• Increase your study level</li>
              </ul>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={handleStudyPromptDecline}
                className="flex-1 px-4 py-2 border rounded text-gray-600 hover:bg-gray-100"
              >
                No, thanks
              </button>
              <button
                onClick={handleStudyPromptAccept}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Yes, log it!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Study Session Indicator */}
      {isStudying && studyStartTime && (
        <div className="fixed bottom-24 right-6 bg-green-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center space-x-2 animate-pulse">
          <span className="text-lg">📚</span>
          <span className="text-sm font-medium">
            Studying: {Math.floor((new Date().getTime() - studyStartTime.getTime()) / 60000)} min
          </span>
        </div>
      )}

      {/* 📊 Profile Modal */}
      {showProfile && profileUser && (
        <div className="fixed inset-0 flex items-center justify-center backdrop-blur-sm bg-white/30 z-20">
          <div className="bg-white/95 backdrop-blur-md w-96 rounded-2xl shadow-2xl p-6 border border-white/50">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-xl font-bold">Study Profile</h3>
              <button onClick={closeProfile} className="text-gray-500 hover:text-gray-700">
                ✕
              </button>
            </div>
            
            <div className="flex items-center mb-4">
              <div className="relative">
                <img
                  src={profileUser.avatar || `https://ui-avatars.com/api/?name=${profileUser.name}`}
                  className="w-20 h-20 rounded-full"
                />
                {profileUser.level && (
                  <span className="absolute -bottom-2 -right-2 bg-yellow-500 text-white text-sm font-bold rounded-full h-8 w-8 flex items-center justify-center border-2 border-white">
                    {profileUser.level}
                  </span>
                )}
              </div>
              <div className="ml-4">
                <h4 className="text-lg font-bold">{profileUser.name}</h4>
                <p className="text-sm text-gray-600">{profileUser.subject || profileUser.subjectStrength}</p>
                <p className="text-xs text-gray-500 mt-1">{profileUser.bio}</p>
              </div>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <h5 className="font-semibold mb-2">Study Statistics</h5>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-3 rounded shadow-sm">
                  <p className="text-xs text-gray-500">Study Sessions</p>
                  <p className="text-xl font-bold">{profileUser.studySessions || 0}</p>
                </div>
                <div className="bg-white p-3 rounded shadow-sm">
                  <p className="text-xs text-gray-500">Study Hours</p>
                  <p className="text-xl font-bold">{profileUser.totalStudyHours?.toFixed(1) || '0'}</p>
                </div>
                <div className="bg-white p-3 rounded shadow-sm">
                  <p className="text-xs text-gray-500">Current Streak</p>
                  <p className="text-xl font-bold flex items-center">
                    {profileUser.streak || 0}
                    {(profileUser.streak || 0) > 2 && <span className="ml-1 text-orange-500">🔥</span>}
                  </p>
                </div>
                <div className="bg-white p-3 rounded shadow-sm">
                  <p className="text-xs text-gray-500">Study Level</p>
                  <p className="text-xl font-bold flex items-center">
                    {profileUser.level || 1}
                    <span className="ml-1 text-yellow-500">⭐</span>
                  </p>
                </div>
              </div>
            </div>
            
            <div className="mb-4">
              <h5 className="font-semibold mb-2">Study Preferences</h5>
              <div className="text-sm">
                <p><span className="font-medium">Style:</span> {profileUser.studyStyle || 'Not specified'}</p>
                <p><span className="font-medium">Time:</span> {profileUser.studyTime || 'Not specified'}</p>
                <p><span className="font-medium">Subject:</span> {profileUser.subject || 'Not specified'}</p>
                <p><span className="font-medium">Strength:</span> {profileUser.subjectStrength || 'Not specified'}</p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={() => {
                  closeProfile();
                  openChat(profileUser);
                }}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                💬 Start Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* �💬 Chat Modal */}
      {showChat && selectedUser && (
        <div className="fixed inset-0 flex items-center justify-center backdrop-blur-sm bg-white/30 z-20">
          <div className="bg-white w-96 rounded-lg shadow-lg p-4">
            <h3 className="text-lg font-bold mb-2">
              Chat with {selectedUser.name}
            </h3>
            <div className="h-64 overflow-y-auto border p-2 mb-2">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`mb-1 ${
                    m.senderId === currentUserId ? "text-right" : "text-left"
                  }`}
                >
                  <span className="text-sm bg-gray-200 px-2 py-1 rounded inline-block">
                    {m.senderId === currentUserId ? "You" : m.senderName}:{" "}
                    {m.text}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex">
              <input
                className="flex-1 border rounded px-2"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
              />
              <button
                onClick={sendMessage}
                disabled={sendingMessage}
                className="ml-2 px-3 py-1 bg-blue-600 text-white rounded"
              >
                Send
              </button>
            </div>
            <button
              onClick={closeChat}
              className="mt-2 text-sm text-red-500 hover:underline"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
