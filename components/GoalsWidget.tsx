import React, { useState, useEffect } from 'react';
import firebase from 'firebase/compat/app';
import { db } from '../firebaseConfig';
import { FirebaseUser } from '../types';
import Card from './common/Card';

interface Goal {
  id: string;
  userId: string;
  title: string;
  description?: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  category: string;
  deadline: firebase.firestore.Timestamp;
  status: string;
  priority: string;
  predictedHoursNeeded?: number;
  recommendedDailyHours?: number;
}

interface GoalsWidgetProps {
  user: FirebaseUser;
  onViewAllClick: () => void;
}

const GoalsWidget: React.FC<GoalsWidgetProps> = ({ user, onViewAllClick }) => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchActiveGoals();
  }, [user]);

  const fetchActiveGoals = async () => {
    try {
      const snapshot = await db.collection('goals')
        .where('userId', '==', user.uid)
        .where('status', '==', 'active')
        .orderBy('deadline', 'asc')
        .limit(3)
        .get();
      
      let fetchedGoals = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Goal));
      
      // Sort by priority in memory (high > medium > low)
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      fetchedGoals = fetchedGoals.sort((a, b) => {
        const priorityDiff = (priorityOrder[b.priority as keyof typeof priorityOrder] || 0) - 
                            (priorityOrder[a.priority as keyof typeof priorityOrder] || 0);
        if (priorityDiff !== 0) return priorityDiff;
        // If same priority, sort by deadline
        return a.deadline.toMillis() - b.deadline.toMillis();
      });
      
      setGoals(fetchedGoals.slice(0, 3));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching goals:', error);
      setLoading(false);
    }
  };

  const getProgressPercentage = (goal: Goal) => {
    return Math.min(100, (goal.currentValue / goal.targetValue) * 100);
  };

  const getDaysRemaining = (deadline: firebase.firestore.Timestamp) => {
    const now = Date.now();
    const deadlineMs = deadline.toMillis();
    const daysLeft = Math.ceil((deadlineMs - now) / (1000 * 60 * 60 * 24));
    return daysLeft;
  };

  const getCategoryEmoji = (category: string) => {
    switch (category) {
      case 'exam': return '📝';
      case 'skill': return '�';
      case 'study': return '📚';
      default: return '🎯';
    }
  };

  const getMotivationalMessage = (progress: number, daysLeft: number) => {
    if (progress >= 100) return { emoji: '🎉', text: 'Goal Achieved!', color: 'text-green-600' };
    if (progress >= 80) return { emoji: '🌟', text: 'Almost there!', color: 'text-green-600' };
    if (progress >= 60) return { emoji: '�', text: 'Great progress!', color: 'text-blue-600' };
    if (progress >= 40) return { emoji: '🚀', text: 'Keep going!', color: 'text-indigo-600' };
    if (daysLeft <= 3) return { emoji: '⚡', text: 'Final push!', color: 'text-yellow-600' };
    return { emoji: '🎯', text: 'You got this!', color: 'text-indigo-600' };
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
          <div className="space-y-3">
            <div className="h-16 bg-gray-200 rounded"></div>
            <div className="h-16 bg-gray-200 rounded"></div>
          </div>
        </div>
      </Card>
    );
  }

  if (goals.length === 0) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <span className="text-2xl">🎯</span>
            <span>Your Goals</span>
          </h3>
        </div>
        <div className="text-center py-8">
          <div className="text-6xl mb-4">�</div>
          <h4 className="text-xl font-semibold text-gray-800 mb-2">Set Your First Goal!</h4>
          <p className="text-gray-600 mb-6">
            Define what you want to achieve and track your progress
          </p>
          <button
            onClick={onViewAllClick}
            className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-medium"
          >
            Create Goal
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <span className="text-2xl">🎯</span>
            <span>My Goals</span>
          </h3>
          <p className="text-sm text-gray-500 mt-1">What you're working to achieve</p>
        </div>
        <button
          onClick={onViewAllClick}
          className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
        >
          <span>Manage Goals</span>
          <span>→</span>
        </button>
      </div>

      <div className="space-y-4">
        {goals.map(goal => {
          const progress = getProgressPercentage(goal);
          const daysLeft = getDaysRemaining(goal.deadline);
          const isUrgent = daysLeft <= 3 && daysLeft >= 0;
          const isOverdue = daysLeft < 0;
          const motivation = getMotivationalMessage(progress, daysLeft);

          return (
            <div
              key={goal.id}
              className={`border-2 rounded-xl p-5 transition-all hover:shadow-lg cursor-pointer ${
                isOverdue ? 'border-red-300 bg-red-50' : 
                isUrgent ? 'border-yellow-300 bg-yellow-50' : 
                progress >= 80 ? 'border-green-300 bg-green-50' :
                'border-indigo-200 bg-indigo-50 hover:border-indigo-400'
              }`}
              onClick={onViewAllClick}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{getCategoryEmoji(goal.category)}</span>
                    <h4 className="font-bold text-gray-900 text-lg">
                      {goal.title}
                    </h4>
                  </div>
                  {goal.description && (
                    <p className="text-sm text-gray-600 line-clamp-2 ml-8">
                      {goal.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Goal Target */}
              <div className="mb-4 ml-8">
                <div className="flex items-center justify-between">
                  <div className="text-sm">
                    <span className="text-gray-500">Target: </span>
                    <span className="font-bold text-gray-900">
                      {goal.currentValue} / {goal.targetValue} {goal.unit}
                    </span>
                  </div>
                  <div className="text-right">
                    {isOverdue ? (
                      <span className="text-sm font-bold text-red-600 px-3 py-1 bg-red-100 rounded-full">
                        ⚠️ Overdue
                      </span>
                    ) : isUrgent ? (
                      <span className="text-sm font-bold text-yellow-600 px-3 py-1 bg-yellow-100 rounded-full">
                        ⏰ {daysLeft}d left
                      </span>
                    ) : (
                      <span className="text-sm text-gray-600 px-3 py-1 bg-white rounded-full border border-gray-200">
                        📅 {daysLeft} days
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-3 ml-8">
                <div className="relative">
                  <div className="w-full bg-white rounded-full h-3 overflow-hidden border border-gray-200">
                    <div
                      className={`h-3 rounded-full transition-all duration-500 ${
                        progress >= 100 ? 'bg-gradient-to-r from-green-400 to-green-600' : 
                        progress >= 75 ? 'bg-gradient-to-r from-blue-400 to-blue-600' : 
                        progress >= 50 ? 'bg-gradient-to-r from-indigo-400 to-indigo-600' : 
                        'bg-gradient-to-r from-orange-400 to-orange-600'
                      }`}
                      style={{ width: `${Math.min(100, progress)}%` }}
                    />
                  </div>
                  <div className="flex justify-between mt-2">
                    <span className="text-sm font-semibold text-gray-700">
                      {progress.toFixed(0)}% Complete
                    </span>
                    {goal.recommendedDailyHours && progress < 100 && (
                      <span className="text-sm text-indigo-600 font-medium">
                        📖 {goal.recommendedDailyHours.toFixed(1)}h/day needed
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Motivational Message */}
              <div className={`ml-8 mt-3 text-center py-2 px-4 rounded-lg bg-white border-2 ${
                progress >= 80 ? 'border-green-200' : 
                isUrgent ? 'border-yellow-200' : 
                'border-indigo-200'
              }`}>
                <span className="text-2xl mr-2">{motivation.emoji}</span>
                <span className={`font-bold ${motivation.color}`}>
                  {motivation.text}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Stats */}
      <div className="mt-6 pt-6 border-t-2 border-gray-200">
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-3 bg-indigo-100 rounded-lg">
            <div className="text-3xl font-bold text-indigo-600">{goals.length}</div>
            <div className="text-xs text-indigo-700 font-medium mt-1">Active Goals</div>
          </div>
          <div className="text-center p-3 bg-green-100 rounded-lg">
            <div className="text-3xl font-bold text-green-600">
              {goals.filter(g => getProgressPercentage(g) >= 75).length}
            </div>
            <div className="text-xs text-green-700 font-medium mt-1">Near Complete</div>
          </div>
          <div className="text-center p-3 bg-yellow-100 rounded-lg">
            <div className="text-3xl font-bold text-yellow-600">
              {goals.filter(g => getDaysRemaining(g.deadline) <= 7).length}
            </div>
            <div className="text-xs text-yellow-700 font-medium mt-1">This Week</div>
          </div>
        </div>
      </div>

      {/* Call to Action */}
      <div className="mt-4 text-center">
        <button
          onClick={onViewAllClick}
          className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:from-indigo-700 hover:to-purple-700 transition font-semibold text-sm"
        >
          View All Goals & Add New
        </button>
      </div>
    </Card>
  );
};

export default GoalsWidget;
