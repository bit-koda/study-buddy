import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import firebase from 'firebase/compat/app';

interface FloatingGoalCardProps {
  userId: string;
}

interface StudyGoal {
  id?: string;
  userId: string;
  targetHours: number;
  targetSessions: number;
  deadline: firebase.firestore.Timestamp;
  createdAt: firebase.firestore.Timestamp;
  completed: boolean;
  startingHours?: number;
  startingSessions?: number;
}

const FloatingGoalCard: React.FC<FloatingGoalCardProps> = ({ userId }) => {
  const [currentGoal, setCurrentGoal] = useState<StudyGoal | null>(null);
  const [currentHours, setCurrentHours] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  // Listen for current goal
  useEffect(() => {
    if (!userId) return;

    const unsubscribe = db.collection('studyGoals')
      .where('userId', '==', userId)
      .where('completed', '==', false)
      .onSnapshot((snapshot) => {
        if (!snapshot.empty) {
          const goals = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as StudyGoal[];

          const activeGoals = goals.filter(goal => !(goal as any).cancelled);
          
          if (activeGoals.length > 0) {
            activeGoals.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
            setCurrentGoal(activeGoals[0]);
          } else {
            setCurrentGoal(null);
          }
        } else {
          setCurrentGoal(null);
        }
      });

    return () => unsubscribe();
  }, [userId]);

  // Get current study hours from filtered sessions (matching StudyProgressReport)
  useEffect(() => {
    if (!userId || !currentGoal) return;

    const unsubscribe = db.collection('studySessions')
      .where('userId', '==', userId)
      .onSnapshot((snapshot) => {
        // Filter sessions AFTER the goal was created
        const goalStartTime = currentGoal.createdAt.toMillis();
        
        const filteredDocs = snapshot.docs.filter(doc => {
          const sessionData = doc.data();
          return sessionData.timestamp && sessionData.timestamp.toMillis() >= goalStartTime;
        });
        
        const totalMinutes = filteredDocs.reduce((sum, doc) => {
          return sum + (doc.data().duration || 0);
        }, 0);
        setCurrentHours(totalMinutes / 60);
      });

    return () => unsubscribe();
  }, [userId, currentGoal]);

  if (!currentGoal || !isVisible) return null;

  // Progress is based on hours since goal creation (not baseline)
  const hoursSinceGoal = currentHours;
  const progressPercent = Math.min(100, (hoursSinceGoal / currentGoal.targetHours) * 100);
  const daysRemaining = Math.ceil(
    (currentGoal.deadline.toDate().getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  
  // Calculate remaining hours needed
  const hoursRemaining = Math.max(0, currentGoal.targetHours - hoursSinceGoal);
  // Calculate daily hours needed (avoid division by zero)
  const dailyHoursNeeded = daysRemaining > 0 ? (hoursRemaining / daysRemaining) : hoursRemaining;

  if (isMinimized) {
    return (
      <div className="fixed bottom-4 left-4 z-50">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-indigo-600 text-white p-3 rounded-full shadow-lg hover:bg-indigo-700 transition-all transform hover:scale-110"
          title="Show Goal"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 max-w-sm">
      <div className="bg-white rounded-lg shadow-2xl border-2 border-indigo-200 p-4 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center">
            <div className="bg-indigo-100 p-2 rounded-full mr-2">
              <svg className="w-4 h-4 text-indigo-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" />
              </svg>
            </div>
            <h3 className="font-bold text-sm text-gray-900">Current Goal</h3>
          </div>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => setIsMinimized(true)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded"
              title="Minimize"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            <button
              onClick={() => setIsVisible(false)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded"
              title="Close"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-gray-600">
            <span>Progress</span>
            <span className="font-semibold">{hoursSinceGoal.toFixed(1)} / {currentGoal.targetHours} hrs</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-500 ${
                progressPercent >= 100 ? 'bg-green-500' : 
                progressPercent >= 75 ? 'bg-indigo-500' : 
                progressPercent >= 50 ? 'bg-blue-500' : 'bg-orange-500'
              }`}
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>

        {/* Details */}
        <div className="mt-3 flex items-center justify-between text-xs">
          <div className="flex items-center text-gray-600">
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>{daysRemaining} days left</span>
          </div>
          <div className={`px-2 py-1 rounded text-xs font-semibold ${
            progressPercent >= 100 ? 'bg-green-100 text-green-800' :
            progressPercent >= 75 ? 'bg-indigo-100 text-indigo-800' :
            progressPercent >= 50 ? 'bg-blue-100 text-blue-800' :
            'bg-orange-100 text-orange-800'
          }`}>
            {progressPercent >= 100 ? '🎉 Complete!' :
             progressPercent >= 75 ? '💪 Almost there!' :
             progressPercent >= 50 ? '🔥 Keep going!' :
             '🚀 Stay focused!'}
          </div>
        </div>

        {/* Motivational message */}
        {progressPercent < 100 && (
          <div className="mt-3 text-xs text-center text-gray-500 italic">
            "{daysRemaining > 0 
              ? `${dailyHoursNeeded.toFixed(1)} hrs/day to reach your goal`
              : hoursRemaining > 0 
                ? `Final push! ${hoursRemaining.toFixed(1)} hrs remaining!`
                : 'Final push! Finish today!'}"
          </div>
        )}
      </div>
    </div>
  );
};

export default FloatingGoalCard;
