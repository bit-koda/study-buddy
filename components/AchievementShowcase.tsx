import React, { useState, useEffect } from 'react';
import Card from './common/Card';
import { db } from '../firebaseConfig';

interface AchievementShowcaseProps {
  userId: string;
}

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  unlocked: boolean;
  unlockedAt?: Date;
  progress?: number;
  requirement?: number;
}

interface Challenge {
  id: string;
  title: string;
  description: string;
  type: string;
  target: number;
  reward: number;
  completedAt: Date;
}

interface Stats {
  totalStudyHours: number;
  totalSessions: number;
  currentStreak: number;
  longestStreak: number;
  totalPoints: number;
  level: number;
  challengesCompleted: number;
  badgesUnlocked: number;
}

const AchievementShowcase: React.FC<AchievementShowcaseProps> = ({ userId }) => {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'badges' | 'challenges'>('overview');
  const [filterRarity, setFilterRarity] = useState<string>('all');

  useEffect(() => {
    loadAchievements();
  }, [userId]);

  const loadAchievements = async () => {
    setLoading(true);
    try {
      // Load study sessions
      const sessionsSnapshot = await db
        .collection('studySessions')
        .where('userId', '==', userId)
        .orderBy('date', 'desc')
        .get();

      const sessions = sessionsSnapshot.docs.map(doc => ({
        ...doc.data(),
        date: doc.data().date?.toDate()
      }));

      // Load completed challenges
      const challengesSnapshot = await db
        .collection('studyChallenges')
        .where('participants', 'array-contains', userId)
        .get();

      const completedChallenges = challengesSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as any))
        .filter((challenge: any) => {
          const participant = challenge.participants?.find((p: any) => p.userId === userId);
          return participant && participant.progress >= challenge.target;
        })
        .map((challenge: any) => {
          const participant = challenge.participants.find((p: any) => p.userId === userId);
          return {
            id: challenge.id,
            title: challenge.title,
            description: challenge.description,
            type: challenge.type,
            target: challenge.target,
            reward: challenge.reward,
            completedAt: participant.completedAt?.toDate() || new Date()
          };
        });

      setChallenges(completedChallenges);

      // Calculate stats
      const totalHours = sessions.reduce((sum: number, s: any) => sum + (s.duration || 0), 0);
      const totalSessions = sessions.length;

      // Calculate streaks
      const { currentStreak, longestStreak } = calculateStreaks(sessions);

      // Calculate badges
      const calculatedBadges = calculateBadges(sessions, totalHours, currentStreak, longestStreak, completedChallenges.length);
      setBadges(calculatedBadges);

      // Calculate points and level
      const totalPoints = calculateTotalPoints(totalHours, completedChallenges, calculatedBadges, currentStreak);
      const level = Math.floor(Math.sqrt(totalPoints / 50)) + 1;

      setStats({
        totalStudyHours: totalHours,
        totalSessions,
        currentStreak,
        longestStreak,
        totalPoints,
        level,
        challengesCompleted: completedChallenges.length,
        badgesUnlocked: calculatedBadges.filter(b => b.unlocked).length
      });

    } catch (error) {
      console.error('Error loading achievements:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStreaks = (sessions: any[]) => {
    if (sessions.length === 0) return { currentStreak: 0, longestStreak: 0 };

    const sortedDates = sessions
      .map(s => new Date(s.date).toDateString())
      .filter((date, index, self) => self.indexOf(date) === index)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    let yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    for (let i = 0; i < sortedDates.length; i++) {
      const date = new Date(sortedDates[i]);
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() - i);

      if (date.toDateString() === expectedDate.toDateString()) {
        currentStreak++;
        tempStreak++;
      } else {
        break;
      }
    }

    for (let i = 0; i < sortedDates.length; i++) {
      if (i === 0 || isConsecutiveDay(new Date(sortedDates[i]), new Date(sortedDates[i - 1]))) {
        tempStreak++;
        longestStreak = Math.max(longestStreak, tempStreak);
      } else {
        tempStreak = 1;
      }
    }

    return { currentStreak, longestStreak };
  };

  const isConsecutiveDay = (date1: Date, date2: Date): boolean => {
    const diff = (date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24);
    return diff === 1;
  };

  const calculateBadges = (sessions: any[], totalHours: number, currentStreak: number, longestStreak: number, challengesCompleted: number): Badge[] => {
    return [
      // Time-based badges
      { id: 'first-hour', name: 'First Hour', description: 'Complete 1 hour of study', icon: '⏱️', category: 'Time', rarity: 'common', unlocked: totalHours >= 1, requirement: 1, progress: Math.min(totalHours, 1) },
      { id: 'ten-hours', name: 'Dedicated', description: 'Complete 10 hours of study', icon: '📚', category: 'Time', rarity: 'common', unlocked: totalHours >= 10, requirement: 10, progress: Math.min(totalHours, 10) },
      { id: 'fifty-hours', name: 'Committed', description: 'Complete 50 hours of study', icon: '🎯', category: 'Time', rarity: 'rare', unlocked: totalHours >= 50, requirement: 50, progress: Math.min(totalHours, 50) },
      { id: 'hundred-hours', name: 'Scholar', description: 'Complete 100 hours of study', icon: '🎓', category: 'Time', rarity: 'epic', unlocked: totalHours >= 100, requirement: 100, progress: Math.min(totalHours, 100) },
      { id: 'master', name: 'Master', description: 'Complete 500 hours of study', icon: '👑', category: 'Time', rarity: 'legendary', unlocked: totalHours >= 500, requirement: 500, progress: Math.min(totalHours, 500) },
      
      // Streak badges
      { id: 'three-day', name: '3-Day Streak', description: 'Study for 3 consecutive days', icon: '🔥', category: 'Streak', rarity: 'common', unlocked: longestStreak >= 3, requirement: 3, progress: Math.min(longestStreak, 3) },
      { id: 'week-warrior', name: 'Week Warrior', description: 'Study for 7 consecutive days', icon: '⚡', category: 'Streak', rarity: 'rare', unlocked: longestStreak >= 7, requirement: 7, progress: Math.min(longestStreak, 7) },
      { id: 'month-master', name: 'Month Master', description: 'Study for 30 consecutive days', icon: '💪', category: 'Streak', rarity: 'epic', unlocked: longestStreak >= 30, requirement: 30, progress: Math.min(longestStreak, 30) },
      { id: 'unstoppable', name: 'Unstoppable', description: 'Study for 100 consecutive days', icon: '🚀', category: 'Streak', rarity: 'legendary', unlocked: longestStreak >= 100, requirement: 100, progress: Math.min(longestStreak, 100) },
      
      // Session badges
      { id: 'first-session', name: 'Getting Started', description: 'Complete your first session', icon: '🌟', category: 'Session', rarity: 'common', unlocked: sessions.length >= 1, requirement: 1, progress: Math.min(sessions.length, 1) },
      { id: 'ten-sessions', name: 'Regular', description: 'Complete 10 study sessions', icon: '📖', category: 'Session', rarity: 'common', unlocked: sessions.length >= 10, requirement: 10, progress: Math.min(sessions.length, 10) },
      { id: 'fifty-sessions', name: 'Consistent', description: 'Complete 50 study sessions', icon: '📝', category: 'Session', rarity: 'rare', unlocked: sessions.length >= 50, requirement: 50, progress: Math.min(sessions.length, 50) },
      { id: 'hundred-sessions', name: 'Veteran', description: 'Complete 100 study sessions', icon: '🏆', category: 'Session', rarity: 'epic', unlocked: sessions.length >= 100, requirement: 100, progress: Math.min(sessions.length, 100) },
      
      // Challenge badges
      { id: 'first-challenge', name: 'Challenger', description: 'Complete your first challenge', icon: '🎯', category: 'Challenge', rarity: 'common', unlocked: challengesCompleted >= 1, requirement: 1, progress: Math.min(challengesCompleted, 1) },
      { id: 'five-challenges', name: 'Competitor', description: 'Complete 5 challenges', icon: '🥉', category: 'Challenge', rarity: 'rare', unlocked: challengesCompleted >= 5, requirement: 5, progress: Math.min(challengesCompleted, 5) },
      { id: 'ten-challenges', name: 'Champion', description: 'Complete 10 challenges', icon: '🥈', category: 'Challenge', rarity: 'epic', unlocked: challengesCompleted >= 10, requirement: 10, progress: Math.min(challengesCompleted, 10) },
      { id: 'twenty-challenges', name: 'Legend', description: 'Complete 20 challenges', icon: '🥇', category: 'Challenge', rarity: 'legendary', unlocked: challengesCompleted >= 20, requirement: 20, progress: Math.min(challengesCompleted, 20) },
    ];
  };

  const calculateTotalPoints = (totalHours: number, challenges: Challenge[], badges: Badge[], currentStreak: number): number => {
    const hoursPoints = totalHours * 10;
    const challengePoints = challenges.reduce((sum, c) => sum + c.reward, 0);
    const badgePoints = badges.filter(b => b.unlocked).reduce((sum, b) => {
      switch (b.rarity) {
        case 'common': return sum + 100;
        case 'rare': return sum + 250;
        case 'epic': return sum + 500;
        case 'legendary': return sum + 1000;
        default: return sum;
      }
    }, 0);
    const streakPoints = currentStreak * 5;
    
    return hoursPoints + challengePoints + badgePoints + streakPoints;
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'bg-gray-100 text-gray-700 border-gray-300';
      case 'rare': return 'bg-blue-100 text-blue-700 border-blue-300';
      case 'epic': return 'bg-purple-100 text-purple-700 border-purple-300';
      case 'legendary': return 'bg-yellow-100 text-yellow-700 border-yellow-300';
      default: return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  };

  const filteredBadges = filterRarity === 'all' 
    ? badges 
    : badges.filter(b => b.rarity === filterRarity);

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="p-6 bg-gradient-to-br from-purple-50 to-pink-50">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <span className="text-3xl">🏆</span>
              <span>Achievement Showcase</span>
            </h2>
            <p className="text-sm text-gray-600 mt-1">Your complete study accomplishments</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-purple-600">Level {stats?.level || 1}</div>
            <div className="text-xs text-gray-600">{stats?.totalPoints.toLocaleString()} Points</div>
          </div>
        </div>

        {/* Stats Grid */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg p-4 text-center shadow-sm">
              <div className="text-2xl mb-1">📚</div>
              <div className="text-2xl font-bold text-gray-900">{stats.totalStudyHours.toFixed(1)}</div>
              <div className="text-xs text-gray-600">Study Hours</div>
            </div>
            <div className="bg-white rounded-lg p-4 text-center shadow-sm">
              <div className="text-2xl mb-1">🔥</div>
              <div className="text-2xl font-bold text-orange-600">{stats.currentStreak}</div>
              <div className="text-xs text-gray-600">Day Streak</div>
            </div>
            <div className="bg-white rounded-lg p-4 text-center shadow-sm">
              <div className="text-2xl mb-1">🎖️</div>
              <div className="text-2xl font-bold text-blue-600">{stats.badgesUnlocked}/{badges.length}</div>
              <div className="text-xs text-gray-600">Badges</div>
            </div>
            <div className="bg-white rounded-lg p-4 text-center shadow-sm">
              <div className="text-2xl mb-1">🏆</div>
              <div className="text-2xl font-bold text-green-600">{stats.challengesCompleted}</div>
              <div className="text-xs text-gray-600">Challenges</div>
            </div>
          </div>
        )}
      </Card>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        {(['overview', 'badges', 'challenges'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 font-semibold text-sm transition-colors ${
              activeTab === tab
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Achievements</h3>
            <div className="space-y-3">
              {[...badges]
                .filter(b => b.unlocked)
                .sort((a, b) => (b.unlockedAt?.getTime() || 0) - (a.unlockedAt?.getTime() || 0))
                .slice(0, 5)
                .map(badge => (
                  <div key={badge.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                    <span className="text-2xl">{badge.icon}</span>
                    <div className="flex-1">
                      <div className="font-semibold text-sm">{badge.name}</div>
                      <div className="text-xs text-gray-600">{badge.description}</div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded ${getRarityColor(badge.rarity)}`}>
                      {badge.rarity}
                    </span>
                  </div>
                ))}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Completed Challenges</h3>
            <div className="space-y-3">
              {challenges.slice(0, 5).map(challenge => (
                <div key={challenge.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                  <span className="text-2xl">🎯</span>
                  <div className="flex-1">
                    <div className="font-semibold text-sm">{challenge.title}</div>
                    <div className="text-xs text-gray-600">{challenge.description}</div>
                  </div>
                  <span className="text-xs font-semibold text-green-600">+{challenge.reward}pts</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'badges' && (
        <Card className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-gray-900">All Badges ({badges.filter(b => b.unlocked).length}/{badges.length})</h3>
            <select
              value={filterRarity}
              onChange={(e) => setFilterRarity(e.target.value)}
              className="px-3 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Rarities</option>
              <option value="common">Common</option>
              <option value="rare">Rare</option>
              <option value="epic">Epic</option>
              <option value="legendary">Legendary</option>
            </select>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredBadges.map(badge => (
              <div
                key={badge.id}
                className={`p-4 rounded-lg border-2 text-center transition-all ${
                  badge.unlocked
                    ? `${getRarityColor(badge.rarity)} shadow-md`
                    : 'bg-gray-50 border-gray-200 opacity-50'
                }`}
              >
                <div className={`text-4xl mb-2 ${!badge.unlocked && 'filter grayscale'}`}>
                  {badge.icon}
                </div>
                <div className="font-semibold text-sm mb-1">{badge.name}</div>
                <div className="text-xs text-gray-600 mb-2">{badge.description}</div>
                {!badge.unlocked && badge.requirement && (
                  <div className="mt-2">
                    <div className="w-full bg-gray-200 rounded-full h-1.5 mb-1">
                      <div
                        className="bg-blue-600 h-1.5 rounded-full"
                        style={{ width: `${((badge.progress || 0) / badge.requirement) * 100}%` }}
                      />
                    </div>
                    <div className="text-xs text-gray-500">
                      {badge.progress || 0}/{badge.requirement}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {activeTab === 'challenges' && (
        <Card className="p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Completed Challenges ({challenges.length})</h3>
          <div className="space-y-3">
            {challenges.map(challenge => (
              <div key={challenge.id} className="p-4 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg border border-green-200">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="font-semibold text-gray-900">{challenge.title}</div>
                    <div className="text-sm text-gray-600 mt-1">{challenge.description}</div>
                  </div>
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                    ✅ Completed
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-gray-600 mt-3">
                  <span>🎯 Target: {challenge.target} hours</span>
                  <span>🏆 Reward: +{challenge.reward} points</span>
                  <span>📅 {challenge.completedAt.toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default AchievementShowcase;
