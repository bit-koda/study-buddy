import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import Card from './common/Card';

interface UserPointsProps {
  userId: string;
}

interface PointsBreakdown {
  studyHours: number;
  challengesCompleted: number;
  badgesUnlocked: number;
  streakBonus: number;
  total: number;
}

const UserPoints: React.FC<UserPointsProps> = ({ userId }) => {
  const [points, setPoints] = useState<PointsBreakdown>({
    studyHours: 0,
    challengesCompleted: 0,
    badgesUnlocked: 0,
    streakBonus: 0,
    total: 0
  });
  const [level, setLevel] = useState(1);
  const [nextLevelPoints, setNextLevelPoints] = useState(100);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    calculatePoints();
  }, [userId]);

  const calculatePoints = async () => {
    try {
      // Calculate points from study hours
      const sessionsSnapshot = await db.collection('studySessions')
        .where('userId', '==', userId)
        .get();
      
      const totalMinutes = sessionsSnapshot.docs.reduce((sum, doc) => sum + (doc.data().duration || 0), 0);
      const studyHoursPoints = Math.floor((totalMinutes / 60) * 10); // 10 points per hour

      // Calculate points from completed challenges
      const challengesSnapshot = await db.collection('studyChallenges')
        .where('participants', 'array-contains', userId)
        .get();

      let challengePoints = 0;
      for (const doc of challengesSnapshot.docs) {
        const challenge = doc.data();
        // Check if user completed this challenge
        const userSessions = sessionsSnapshot.docs.filter(s => {
          const timestamp = s.data().timestamp?.toDate();
          return timestamp && timestamp >= challenge.startDate.toDate() && timestamp <= challenge.endDate.toDate();
        });

        let progress = 0;
        if (challenge.unit === 'hours') {
          progress = userSessions.reduce((sum, s) => sum + (s.data().duration || 0), 0) / 60;
        } else if (challenge.unit === 'sessions') {
          progress = userSessions.length;
        }

        if (progress >= challenge.target) {
          challengePoints += challenge.reward || 100;
        }
      }

      // Calculate points from badges (simulate - in real app would check actual unlocked badges)
      const badgePoints = Math.min(Math.floor(totalMinutes / 60 / 10) * 50, 1000); // Up to 1000 points from badges

      // Calculate streak bonus
      const streak = calculateStreak(sessionsSnapshot.docs);
      const streakPoints = streak * 5; // 5 points per day streak

      const totalPoints = studyHoursPoints + challengePoints + badgePoints + streakPoints;

      setPoints({
        studyHours: studyHoursPoints,
        challengesCompleted: challengePoints,
        badgesUnlocked: badgePoints,
        streakBonus: streakPoints,
        total: totalPoints
      });

      // Calculate level (100 points per level, exponential growth)
      const calculatedLevel = Math.floor(Math.sqrt(totalPoints / 50)) + 1;
      setLevel(calculatedLevel);
      setNextLevelPoints(Math.pow(calculatedLevel, 2) * 50);

      setLoading(false);
    } catch (error) {
      console.error('Error calculating points:', error);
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

    for (let i = uniqueDates.length - 1; i >= 0; i--) {
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() - streak);
      const expected = expectedDate.toISOString().split('T')[0];

      if (uniqueDates[i] === expected) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  };

  const currentLevelBase = Math.pow(level - 1, 2) * 50;
  const pointsInCurrentLevel = points.total - currentLevelBase;
  const pointsNeededForNextLevel = nextLevelPoints - currentLevelBase;
  const progressToNextLevel = Math.min((pointsInCurrentLevel / pointsNeededForNextLevel) * 100, 100);

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <span className="text-2xl">⭐</span>
            <span>Your Points & Level</span>
          </h3>
          <p className="text-sm text-gray-600 mt-1">Earn points through study activities</p>
        </div>
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center shadow-lg">
            <span className="text-2xl font-bold text-white">{level}</span>
          </div>
          <div className="text-xs text-gray-600 mt-1 font-semibold">Level {level}</div>
        </div>
      </div>

      {/* Total Points Display */}
      <div className="bg-white rounded-xl p-6 mb-6 shadow-md">
        <div className="text-center mb-4">
          <div className="text-5xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            {points.total.toLocaleString()}
          </div>
          <div className="text-sm text-gray-600 font-medium">Total Points</div>
        </div>

        {/* Progress to Next Level */}
        <div>
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>Level {level}</span>
            <span className="font-semibold">{progressToNextLevel.toFixed(1)}% to Level {level + 1}</span>
          </div>
          <div className="h-4 bg-gray-200 rounded-full overflow-hidden shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-500 shadow-sm"
              style={{ width: `${progressToNextLevel.toFixed(2)}%` }}
            />
          </div>
          <div className="text-xs text-gray-500 mt-1 text-right">
            {(nextLevelPoints - points.total).toLocaleString()} points to next level
          </div>
        </div>
      </div>

      {/* Points Breakdown */}
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm mb-3">Points Breakdown</h4>
        
        <div className="flex items-center justify-between p-3 bg-white rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <span className="text-xl">📚</span>
            </div>
            <div>
              <div className="font-semibold text-gray-900">Study Hours</div>
              <div className="text-xs text-gray-600">10 pts per hour</div>
            </div>
          </div>
          <div className="text-lg font-bold text-blue-600">+{points.studyHours}</div>
        </div>

        <div className="flex items-center justify-between p-3 bg-white rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
              <span className="text-xl">🏆</span>
            </div>
            <div>
              <div className="font-semibold text-gray-900">Challenges</div>
              <div className="text-xs text-gray-600">Completed challenges</div>
            </div>
          </div>
          <div className="text-lg font-bold text-green-600">+{points.challengesCompleted}</div>
        </div>

        <div className="flex items-center justify-between p-3 bg-white rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
              <span className="text-xl">🎖️</span>
            </div>
            <div>
              <div className="font-semibold text-gray-900">Badges</div>
              <div className="text-xs text-gray-600">Unlocked achievements</div>
            </div>
          </div>
          <div className="text-lg font-bold text-purple-600">+{points.badgesUnlocked}</div>
        </div>

        <div className="flex items-center justify-between p-3 bg-white rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
              <span className="text-xl">🔥</span>
            </div>
            <div>
              <div className="font-semibold text-gray-900">Streak Bonus</div>
              <div className="text-xs text-gray-600">5 pts per day</div>
            </div>
          </div>
          <div className="text-lg font-bold text-orange-600">+{points.streakBonus}</div>
        </div>
      </div>

      {/* Tips */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
        <div className="text-sm">
          <div className="font-semibold text-blue-900 mb-2">💡 Earn More Points:</div>
          <ul className="text-blue-800 space-y-1 text-xs">
            <li>• Study daily to build your streak</li>
            <li>• Complete challenges for big bonuses</li>
            <li>• Unlock rare badges for extra points</li>
            <li>• Join study groups for multiplier</li>
          </ul>
        </div>
      </div>
    </Card>
  );
};

export default UserPoints;
