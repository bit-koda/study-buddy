import React, { useState, useEffect } from 'react';
import Card from './common/Card';
import { db } from '../firebaseConfig';

interface OfflineModeProps {
  userId: string;
}

interface PendingAction {
  id: string;
  type: 'session' | 'goal' | 'challenge' | 'note';
  data: any;
  timestamp: number;
}

const OfflineMode: React.FC<OfflineModeProps> = ({ userId }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  useEffect(() => {
    // Load pending actions from localStorage
    loadPendingActions();
    
    // Set up online/offline listeners
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check sync status periodically
    const interval = setInterval(checkAndSync, 30000); // Every 30 seconds

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const loadPendingActions = () => {
    const saved = localStorage.getItem(`offline-queue-${userId}`);
    if (saved) {
      setPendingActions(JSON.parse(saved));
    }

    const lastSyncSaved = localStorage.getItem(`last-sync-${userId}`);
    if (lastSyncSaved) {
      setLastSync(new Date(lastSyncSaved));
    }
  };

  const savePendingActions = (actions: PendingAction[]) => {
    localStorage.setItem(`offline-queue-${userId}`, JSON.stringify(actions));
    setPendingActions(actions);
  };

  const handleOnline = () => {
    setIsOnline(true);
    syncPendingActions();
  };

  const handleOffline = () => {
    setIsOnline(false);
  };

  const checkAndSync = () => {
    if (navigator.onLine && pendingActions.length > 0) {
      syncPendingActions();
    }
  };

  const syncPendingActions = async () => {
    if (pendingActions.length === 0 || syncing) return;

    setSyncing(true);
    const successfulSyncs: string[] = [];

    try {
      for (const action of pendingActions) {
        try {
          switch (action.type) {
            case 'session':
              await db.collection('studySessions').add(action.data);
              break;
            case 'goal':
              await db.collection('studyGoals').add(action.data);
              break;
            case 'challenge':
              await db.collection('studyChallenges').doc(action.data.id).update(action.data.update);
              break;
            case 'note':
              await db.collection('notes').add(action.data);
              break;
          }
          successfulSyncs.push(action.id);
        } catch (error) {
          console.error(`Failed to sync action ${action.id}:`, error);
        }
      }

      // Remove successfully synced actions
      const remaining = pendingActions.filter(a => !successfulSyncs.includes(a.id));
      savePendingActions(remaining);

      const now = new Date();
      setLastSync(now);
      localStorage.setItem(`last-sync-${userId}`, now.toISOString());
    } catch (error) {
      console.error('Sync error:', error);
    } finally {
      setSyncing(false);
    }
  };

  const addPendingAction = (type: PendingAction['type'], data: any) => {
    const action: PendingAction = {
      id: `${Date.now()}-${Math.random()}`,
      type,
      data,
      timestamp: Date.now()
    };

    const updated = [...pendingActions, action];
    savePendingActions(updated);

    // Try to sync immediately if online
    if (navigator.onLine) {
      setTimeout(() => syncPendingActions(), 1000);
    }
  };

  const clearPendingActions = () => {
    savePendingActions([]);
  };

  // Expose addPendingAction globally for other components to use
  useEffect(() => {
    (window as any).addOfflineAction = addPendingAction;
  }, [pendingActions]);

  return (
    <Card className={`p-6 ${isOnline ? 'bg-green-50' : 'bg-orange-50'}`}>
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <span className="text-2xl">{isOnline ? '🌐' : '📴'}</span>
            <span>Offline Mode</span>
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            {isOnline ? 'Connected to internet' : 'Working offline - data will sync later'}
          </p>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-semibold ${
          isOnline ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
        }`}>
          {isOnline ? '● Online' : '○ Offline'}
        </div>
      </div>

      {/* Status Info */}
      <div className="space-y-3 mb-4">
        <div className="flex items-center justify-between p-3 bg-white rounded-lg">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
              pendingActions.length > 0 ? 'bg-orange-100' : 'bg-green-100'
            }`}>
              <span className="text-xl">
                {pendingActions.length > 0 ? '⏳' : '✅'}
              </span>
            </div>
            <div>
              <div className="font-semibold text-gray-900">Pending Actions</div>
              <div className="text-xs text-gray-600">
                {pendingActions.length === 0 
                  ? 'All synced' 
                  : `${pendingActions.length} items waiting to sync`}
              </div>
            </div>
          </div>
          {pendingActions.length > 0 && isOnline && (
            <button
              onClick={syncPendingActions}
              disabled={syncing}
              className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold rounded-full transition-colors disabled:opacity-50"
            >
              {syncing ? 'Syncing...' : 'Sync Now'}
            </button>
          )}
        </div>

        {lastSync && (
          <div className="flex items-center justify-between p-3 bg-white rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                <span className="text-xl">🔄</span>
              </div>
              <div>
                <div className="font-semibold text-gray-900">Last Sync</div>
                <div className="text-xs text-gray-600">
                  {lastSync.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pending Actions List */}
      {pendingActions.length > 0 && (
        <div className="mb-4">
          <h4 className="font-semibold text-gray-900 text-sm mb-2">Pending Sync Queue</h4>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {pendingActions.map((action, index) => (
              <div key={action.id} className="flex items-center gap-2 p-2 bg-white rounded text-sm">
                <span className="text-gray-500">#{index + 1}</span>
                <span className="flex-1 font-medium text-gray-700">
                  {action.type.charAt(0).toUpperCase() + action.type.slice(1)}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(action.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
          {pendingActions.length > 0 && (
            <button
              onClick={clearPendingActions}
              className="mt-2 w-full py-2 text-xs text-red-600 hover:bg-red-50 rounded transition-colors"
            >
              Clear Queue
            </button>
          )}
        </div>
      )}

      {/* Features Info */}
      <div className="p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
        <div className="text-sm">
          <div className="font-semibold text-blue-900 mb-2">🔒 Offline Features:</div>
          <ul className="text-blue-800 space-y-1 text-xs">
            <li>• Create study sessions offline</li>
            <li>• Set goals and track progress</li>
            <li>• View cached data and statistics</li>
            <li>• Auto-sync when connection returns</li>
          </ul>
        </div>
      </div>

      {!isOnline && (
        <div className="mt-4 p-3 bg-orange-100 rounded-lg border-2 border-orange-300">
          <div className="flex items-start gap-2">
            <span className="text-lg">⚠️</span>
            <div className="text-sm text-orange-800">
              <div className="font-semibold mb-1">You're working offline</div>
              <div className="text-xs">
                Your changes are being saved locally and will automatically sync when you reconnect to the internet.
              </div>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default OfflineMode;
