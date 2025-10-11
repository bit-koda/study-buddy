import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import Card from './common/Card';

interface BadgesProps {
  userId: string;
}

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: Date;
  progress?: number;
  target?: number;
  category: 'study' | 'streak' | 'social' | 'achievement';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

const Badges: React.FC<BadgesProps> = ({ userId }) => {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [loading, setLoading] = useState(true);

  const allBadges: Omit<Badge, 'unlocked' | 'unlockedAt' | 'progress'>[] = [
    // Study Time Badges
    { id: 'first-hour', name: 'First Steps', description: 'Complete your first hour of studying', icon: '🎯', target: 1, category: 'study', rarity: 'common' },
    { id: 'ten-hours', name: 'Getting Started', description: 'Study for 10 hours total', icon: '📚', target: 10, category: 'study', rarity: 'common' },
    { id: 'fifty-hours', name: 'Dedicated Learner', description: 'Study for 50 hours total', icon: '⭐', target: 50, category: 'study', rarity: 'rare' },
    { id: 'hundred-hours', name: 'Scholar', description: 'Study for 100 hours total', icon: '🎓', target: 100, category: 'study', rarity: 'epic' },
    { id: 'five-hundred-hours', name: 'Master Scholar', description: 'Study for 500 hours total', icon: '👑', target: 500, category: 'study', rarity: 'legendary' },
    
    // Streak Badges
    { id: 'three-day-streak', name: 'Consistency', description: 'Study 3 days in a row', icon: '🔥', target: 3, category: 'streak', rarity: 'common' },
    { id: 'seven-day-streak', name: 'Week Warrior', description: 'Study 7 days in a row', icon: '💪', target: 7, category: 'streak', rarity: 'rare' },
    { id: 'thirty-day-streak', name: 'Monthly Master', description: 'Study 30 days in a row', icon: '🏆', target: 30, category: 'streak', rarity: 'epic' },
    { id: 'hundred-day-streak', name: 'Unstoppable', description: 'Study 100 days in a row', icon: '💎', target: 100, category: 'streak', rarity: 'legendary' },
    
    // Session Badges
    { id: 'early-bird', name: 'Early Bird', description: 'Complete a study session before 6 AM', icon: '🌅', target: 1, category: 'achievement', rarity: 'rare' },
    { id: 'night-owl', name: 'Night Owl', description: 'Complete a study session after 11 PM', icon: '🦉', target: 1, category: 'achievement', rarity: 'rare' },
    { id: 'marathon', name: 'Marathon Session', description: 'Study for 4 hours in one session', icon: '⚡', target: 240, category: 'achievement', rarity: 'epic' },
    { id: 'weekend-warrior', name: 'Weekend Warrior', description: 'Study on both Saturday and Sunday', icon: '💼', target: 2, category: 'achievement', rarity: 'common' },
    
    // Social Badges
    { id: 'first-partner', name: 'Team Player', description: 'Find your first study partner', icon: '🤝', target: 1, category: 'social', rarity: 'common' },
    { id: 'group-creator', name: 'Community Builder', description: 'Create a study group', icon: '👥', target: 1, category: 'social', rarity: 'rare' },
    { id: 'helpful', name: 'Helpful Friend', description: 'Share 10 resources with partners', icon: '🎁', target: 10, category: 'social', rarity: 'rare' },
    
    // Goal Badges
    { id: 'first-goal', name: 'Goal Setter', description: 'Set your first study goal', icon: '🎯', target: 1, category: 'achievement', rarity: 'common' },
    { id: 'goal-achiever', name: 'Goal Achiever', description: 'Complete 5 study goals', icon: '✅', target: 5, category: 'achievement', rarity: 'rare' },
    { id: 'overachiever', name: 'Overachiever', description: 'Exceed a goal by 50%', icon: '🚀', target: 1, category: 'achievement', rarity: 'epic' },
    
    // Special Badges
    { id: 'perfect-week', name: 'Perfect Week', description: 'Meet your daily goal every day for a week', icon: '🌟', target: 7, category: 'achievement', rarity: 'epic' },
    { id: 'comeback', name: 'Comeback', description: 'Study after a 30-day break', icon: '💪', target: 1, category: 'achievement', rarity: 'rare' },
  ];

  useEffect(() => {
    fetchBadges();
  }, [userId]);

  const fetchBadges = async () => {
    try {
      // Fetch user stats
      const sessionsSnapshot = await db.collection('studySessions')
        .where('userId', '==', userId)
        .get();

      const goalsSnapshot = await db.collection('studyGoals')
        .where('userId', '==', userId)
        .get();

      const partnersSnapshot = await db.collection('studyPartners')
        .where('userId', '==', userId)
        .get();

      // Calculate stats
      const totalHours = sessionsSnapshot.docs.reduce((sum, doc) => sum + (doc.data().duration || 0), 0) / 60;
      const streak = calculateStreak(sessionsSnapshot.docs);
      const completedGoals = goalsSnapshot.docs.filter(doc => {
        const data = doc.data();
        return data.progress >= data.targetHours;
      }).length;

      // Check for special achievements
      const hasEarlyBird = sessionsSnapshot.docs.some(doc => {
        const timestamp = doc.data().timestamp?.toDate();
        return timestamp && timestamp.getHours() < 6;
      });

      const hasNightOwl = sessionsSnapshot.docs.some(doc => {
        const timestamp = doc.data().timestamp?.toDate();
        return timestamp && timestamp.getHours() >= 23;
      });

      const hasMarathonSession = sessionsSnapshot.docs.some(doc => doc.data().duration >= 240);
      const hasWeekendWarrior = checkWeekendWarrior(sessionsSnapshot.docs);
      const hasOverachiever = goalsSnapshot.docs.some(doc => {
        const data = doc.data();
        return data.progress >= data.targetHours * 1.5;
      });

      // Unlock badges based on criteria
      const unlockedBadges = allBadges.map(badge => {
        let unlocked = false;
        let progress = 0;

        switch (badge.id) {
          // Study time badges
          case 'first-hour': unlocked = totalHours >= 1; progress = totalHours; break;
          case 'ten-hours': unlocked = totalHours >= 10; progress = totalHours; break;
          case 'fifty-hours': unlocked = totalHours >= 50; progress = totalHours; break;
          case 'hundred-hours': unlocked = totalHours >= 100; progress = totalHours; break;
          case 'five-hundred-hours': unlocked = totalHours >= 500; progress = totalHours; break;
          
          // Streak badges
          case 'three-day-streak': unlocked = streak >= 3; progress = streak; break;
          case 'seven-day-streak': unlocked = streak >= 7; progress = streak; break;
          case 'thirty-day-streak': unlocked = streak >= 30; progress = streak; break;
          case 'hundred-day-streak': unlocked = streak >= 100; progress = streak; break;
          
          // Achievement badges
          case 'early-bird': unlocked = hasEarlyBird; progress = hasEarlyBird ? 1 : 0; break;
          case 'night-owl': unlocked = hasNightOwl; progress = hasNightOwl ? 1 : 0; break;
          case 'marathon': unlocked = hasMarathonSession; progress = hasMarathonSession ? 1 : 0; break;
          case 'weekend-warrior': unlocked = hasWeekendWarrior; progress = hasWeekendWarrior ? 1 : 0; break;
          
          // Social badges
          case 'first-partner': unlocked = partnersSnapshot.size >= 1; progress = partnersSnapshot.size; break;
          case 'group-creator': progress = 0; break; // Would need groups collection
          case 'helpful': progress = 0; break; // Would need resource shares tracking
          
          // Goal badges
          case 'first-goal': unlocked = goalsSnapshot.size >= 1; progress = goalsSnapshot.size; break;
          case 'goal-achiever': unlocked = completedGoals >= 5; progress = completedGoals; break;
          case 'overachiever': unlocked = hasOverachiever; progress = hasOverachiever ? 1 : 0; break;
          
          // Special badges
          case 'perfect-week': progress = 0; break; // Would need daily goal tracking
          case 'comeback': progress = 0; break; // Would need to check for breaks
        }

        return {
          ...badge,
          unlocked,
          progress,
          unlockedAt: unlocked ? new Date() : undefined
        };
      });

      setBadges(unlockedBadges);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching badges:', error);
      setLoading(false);
    }
  };

  const calculateStreak = (sessions: any[]): number => {
    const dates = sessions
      .map(doc => doc.data().timestamp?.toDate())
      .filter(date => date)
      .map(date => date!.toISOString().split('T')[0])
      .sort();

    const uniqueDates = [...new Set(dates)];
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];

    for (let i = uniqueDates.length - 1; i >= 0; i--) {
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() - streak);
      const expected = expectedDate.toISOString().split('T')[0];

      if (uniqueDates[i] === expected || (i === uniqueDates.length - 1 && uniqueDates[i] === today)) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  };

  const checkWeekendWarrior = (sessions: any[]): boolean => {
    const recentSessions = sessions.filter(doc => {
      const date = doc.data().timestamp?.toDate();
      if (!date) return false;
      const daysAgo = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24);
      return daysAgo <= 7;
    });

    const hasSaturday = recentSessions.some(doc => doc.data().timestamp?.toDate().getDay() === 6);
    const hasSunday = recentSessions.some(doc => doc.data().timestamp?.toDate().getDay() === 0);

    return hasSaturday && hasSunday;
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'text-gray-600 bg-gray-100';
      case 'rare': return 'text-blue-600 bg-blue-100';
      case 'epic': return 'text-purple-600 bg-purple-100';
      case 'legendary': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getRarityGlow = (rarity: string) => {
    switch (rarity) {
      case 'legendary': return 'shadow-lg shadow-yellow-300';
      case 'epic': return 'shadow-lg shadow-purple-300';
      case 'rare': return 'shadow-md shadow-blue-200';
      default: return '';
    }
  };

  const filteredBadges = badges.filter(badge => {
    if (filter === 'unlocked') return badge.unlocked;
    if (filter === 'locked') return !badge.unlocked;
    return true;
  });

  const unlockedCount = badges.filter(b => b.unlocked).length;
  const totalCount = badges.length;

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <span className="text-2xl">🏆</span>
              <span>Badges & Achievements</span>
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              {unlockedCount} of {totalCount} badges unlocked ({Math.round((unlockedCount / totalCount) * 100)}%)
            </p>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'all' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unlocked')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'unlocked' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Unlocked
            </button>
            <button
              onClick={() => setFilter('locked')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'locked' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Locked
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mb-6">
          <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500"
              style={{ width: `${(unlockedCount / totalCount) * 100}%` }}
            />
          </div>
        </div>

        {/* Badges Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {filteredBadges.map(badge => (
            <button
              key={badge.id}
              onClick={() => setSelectedBadge(badge)}
              className={`p-4 rounded-xl transition-all hover:scale-105 ${
                badge.unlocked
                  ? `bg-white border-2 ${getRarityColor(badge.rarity).replace('text-', 'border-').replace('bg-', '')} ${getRarityGlow(badge.rarity)}`
                  : 'bg-gray-100 border-2 border-gray-200 opacity-60'
              }`}
            >
              <div className={`text-4xl mb-2 ${!badge.unlocked && 'grayscale opacity-40'}`}>
                {badge.icon}
              </div>
              <div className="text-xs font-semibold text-gray-800 truncate">
                {badge.name}
              </div>
              {badge.unlocked && (
                <div className={`text-xs mt-1 px-2 py-0.5 rounded-full ${getRarityColor(badge.rarity)}`}>
                  {badge.rarity}
                </div>
              )}
              {!badge.unlocked && badge.target && badge.progress !== undefined && (
                <div className="mt-2">
                  <div className="text-xs text-gray-600">
                    {Math.min(badge.progress, badge.target)}/{badge.target}
                  </div>
                  <div className="h-1 bg-gray-200 rounded-full mt-1">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${Math.min((badge.progress / badge.target) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      </Card>

      {/* Badge Detail Modal */}
      {selectedBadge && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedBadge(null)}>
          <Card className={`max-w-md w-full p-6 ${getRarityGlow(selectedBadge.rarity)}`} onClick={(e) => e.stopPropagation()}>
            <div className="text-center">
              <div className={`text-6xl mb-4 ${!selectedBadge.unlocked && 'grayscale opacity-40'}`}>
                {selectedBadge.icon}
              </div>
              <h4 className="text-2xl font-bold text-gray-900 mb-2">{selectedBadge.name}</h4>
              <div className={`inline-block px-3 py-1 rounded-full text-sm font-semibold mb-4 ${getRarityColor(selectedBadge.rarity)}`}>
                {selectedBadge.rarity.toUpperCase()}
              </div>
              <p className="text-gray-700 mb-6">{selectedBadge.description}</p>
              
              {selectedBadge.unlocked ? (
                <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
                  <div className="text-green-700 font-semibold mb-1">✓ Unlocked!</div>
                  {selectedBadge.unlockedAt && (
                    <div className="text-sm text-green-600">
                      {selectedBadge.unlockedAt.toLocaleDateString()}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedBadge.target && selectedBadge.progress !== undefined && (
                    <div>
                      <div className="flex justify-between text-sm text-gray-600 mb-1">
                        <span>Progress</span>
                        <span>{Math.min(selectedBadge.progress, selectedBadge.target)}/{selectedBadge.target}</span>
                      </div>
                      <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all"
                          style={{ width: `${Math.min((selectedBadge.progress / selectedBadge.target) * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <div className="bg-gray-50 border-2 border-gray-200 rounded-lg p-4">
                    <div className="text-gray-700 font-semibold">🔒 Locked</div>
                    <div className="text-sm text-gray-600 mt-1">
                      {selectedBadge.target && selectedBadge.progress !== undefined
                        ? `${selectedBadge.target - Math.min(selectedBadge.progress, selectedBadge.target)} more to go!`
                        : 'Complete the requirement to unlock'}
                    </div>
                  </div>
                </div>
              )}
              
              <button
                onClick={() => setSelectedBadge(null)}
                className="mt-6 w-full py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Badges;
