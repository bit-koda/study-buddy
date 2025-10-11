
import React, { useState, useEffect, useCallback } from 'react';
import { auth, db, isFirebaseConfigured, enableFirebaseDebugLogging } from './firebaseConfig';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import FirebaseNotConfigured from './components/FirebaseNotConfigured';
import FirebaseConnectivityError from './components/FirebaseConnectivityError';
import FloatingGoalCard from './components/FloatingGoalCard';
import { FirebaseUser } from './types';

const App: React.FC = () => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [isCheckingConnection, setIsCheckingConnection] = useState(true);

  // First, check if Firebase config is valid.
  if (!isFirebaseConfigured) {
    return <FirebaseNotConfigured />;
  }

  // Load user's theme preferences
  useEffect(() => {
    if (user?.uid) {
      loadUserTheme(user.uid);
    }
  }, [user?.uid]);

  const loadUserTheme = async (userId: string) => {
    try {
      const docRef = db.collection('users').doc(userId);
      const doc = await docRef.get();
      
      if (doc.exists) {
        const data = doc.data();
        const themePrefs = data?.themePreferences;
        
        if (themePrefs) {
          applyGlobalTheme(
            themePrefs.mode || 'light',
            themePrefs.colorScheme || 'default',
            themePrefs.seasonalTheme || 'none'
          );
        }
      }
    } catch (error) {
      console.error('Error loading user theme:', error);
    }
  };

  const applyGlobalTheme = (
    mode: 'light' | 'dark' | 'auto',
    colorScheme: string,
    seasonalTheme: string
  ) => {
    const root = document.documentElement;
    const body = document.body;
    
    // Apply dark mode
    if (mode === 'dark') {
      body.classList.add('dark');
      body.style.backgroundColor = '#1F2937';
      body.style.color = '#F9FAFB';
    } else if (mode === 'light') {
      body.classList.remove('dark');
      body.style.backgroundColor = '#F9FAFB';
      body.style.color = '#111827';
    } else {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        body.classList.add('dark');
        body.style.backgroundColor = '#1F2937';
        body.style.color = '#F9FAFB';
      } else {
        body.classList.remove('dark');
        body.style.backgroundColor = '#F9FAFB';
        body.style.color = '#111827';
      }
    }

    // Apply color scheme
    const colorSchemes: Record<string, any> = {
      default: { 
        primary: '#4F46E5', 
        primaryLight: '#6366F1',
        secondary: '#7C3AED', 
        accent: '#EC4899'
      },
      ocean: { 
        primary: '#0EA5E9', 
        primaryLight: '#38BDF8',
        secondary: '#06B6D4', 
        accent: '#14B8A6'
      },
      forest: { 
        primary: '#059669', 
        primaryLight: '#10B981',
        secondary: '#10B981', 
        accent: '#84CC16'
      },
      sunset: { 
        primary: '#F97316', 
        primaryLight: '#FB923C',
        secondary: '#F59E0B', 
        accent: '#EF4444'
      },
      lavender: { 
        primary: '#8B5CF6', 
        primaryLight: '#A78BFA',
        secondary: '#A78BFA', 
        accent: '#C084FC'
      },
      monochrome: { 
        primary: '#64748B', 
        primaryLight: '#94A3B8',
        secondary: '#475569', 
        accent: '#334155'
      }
    };

    const colors = colorSchemes[colorScheme] || colorSchemes.default;
    
    const style = document.getElementById('dynamic-theme-styles');
    if (style) {
      style.remove();
    }
    
    const newStyle = document.createElement('style');
    newStyle.id = 'dynamic-theme-styles';
    newStyle.innerHTML = `
      .bg-indigo-600 { background-color: ${colors.primary} !important; }
      .bg-indigo-100 { background-color: ${colors.primary}22 !important; }
      .bg-indigo-50 { background-color: ${colors.primary}11 !important; }
      .hover\\:bg-indigo-700:hover { background-color: ${colors.primaryLight} !important; }
      .text-indigo-600 { color: ${colors.primary} !important; }
      .text-indigo-700 { color: ${colors.primaryLight} !important; }
      .border-indigo-600 { border-color: ${colors.primary} !important; }
      .border-indigo-500 { border-color: ${colors.primary} !important; }
      .ring-indigo-500 { --tw-ring-color: ${colors.primary} !important; }
      .from-indigo-50 { --tw-gradient-from: ${colors.primary}11 !important; }
      .to-purple-50 { --tw-gradient-to: ${colors.secondary}11 !important; }
      .bg-purple-600 { background-color: ${colors.secondary} !important; }
      .text-purple-600 { color: ${colors.secondary} !important; }
      .from-blue-500 { --tw-gradient-from: ${colors.primary} !important; }
      .to-purple-500 { --tw-gradient-to: ${colors.secondary} !important; }
    `;
    document.head.appendChild(newStyle);

    root.setAttribute('data-seasonal-theme', seasonalTheme);
  };

  const checkFirestore = useCallback(async () => {
    setIsCheckingConnection(true);
    setFirestoreError(null); // Reset error before retrying
    try {
  // Perform a simple server-only read.
  // Use a non-reserved collection name for the health check. Firestore
  // reserves collection names wrapped in double underscores (e.g. __name__)
  // which will cause an error when accessed. Use `health_check` instead.
  // Avoid reserved document IDs that start/end with double underscores.
  // Use a simple non-reserved doc id for the health check.
  await db.collection('health_check').doc('health_check_doc').get({ source: 'server' });
      // If successful, it means the database exists and rules are open.
      setFirestoreError(null);
    } catch (error: any) {
      if (error.code === 'permission-denied') {
        // This is a GOOD sign. It means the database is online and reachable,
        // but our health check is blocked by security rules (as it should be).
        // We can safely proceed.
        setFirestoreError(null);
      } else if (error.code === 'unavailable' || error.message.includes('offline')) {
        // This is the definitive "database not created" or "offline" error.
        setFirestoreError(
          'Could not connect to Firestore. This often means the database has not been created yet in your Firebase project. Please follow the steps below and retry.'
        );
      } else {
        // Handle other potential errors during startup.
        console.error("An unexpected Firestore error occurred:", error);
        setFirestoreError('An unexpected error occurred while connecting to the database.');
      }
    } finally {
      setIsCheckingConnection(false);
    }
  }, []);

  useEffect(() => {
    // Enable verbose Firestore debug logging (only in development).
    if ((import.meta as any).env?.MODE !== 'production') {
      try {
        enableFirebaseDebugLogging();
      } catch (e) {
        // eslint-disable-next-line no-console
        console.warn('[App] enableFirebaseDebugLogging failed', e);
      }
    }
    // Perform initial check on startup
    checkFirestore();

    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      // Debug: Log auth state changes and ID token to help diagnose permission issues.
      try {
        if (currentUser) {
          const token = await currentUser.getIdToken();
          // eslint-disable-next-line no-console
          console.info('[App] auth.onAuthStateChanged: signed-in', { uid: currentUser.uid, email: currentUser.email });
          // eslint-disable-next-line no-console
          console.debug('[App] currentIdToken (truncated):', token?.slice(0, 80) + '...');
        } else {
          // eslint-disable-next-line no-console
          console.info('[App] auth.onAuthStateChanged: signed-out');
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[App] Failed to read ID token on auth change', err);
      }

      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [checkFirestore]);

  // The overall loading state depends on both auth and the initial connection check.
  // Show the loader only if there isn't already an error being displayed.
  if ((authLoading || isCheckingConnection) && !firestoreError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (firestoreError) {
    return <FirebaseConnectivityError message={firestoreError} onRetry={checkFirestore} isRetrying={isCheckingConnection} />;
  }

  if (!user) {
    return <Login />;
  }

  return (
    <>
      <Dashboard user={user} />
      <FloatingGoalCard userId={user.uid} />
    </>
  );
};

export default App;
