import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import firebase from 'firebase/compat/app';
import Card from './common/Card';

interface StudyChallengesProps {
  userId: string;
  userName: string;
}

interface Challenge {
  id: string;
  name: string;
  description: string;
  type: 'daily' | 'weekly' | 'monthly' | 'custom';
  target: number;
  unit: 'hours' | 'sessions' | 'days';
  startDate: Date;
  endDate: Date;
  participants: string[];
  createdBy: string;
  icon: string;
  reward: number; // points
}

interface UserProgress {
  userId: string;
  userName: string;
  progress: number;
  completed: boolean;
}

const StudyChallenges: React.FC<StudyChallengesProps> = ({ userId, userName }) => {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [userProgress, setUserProgress] = useState<Map<string, UserProgress>>(new Map());
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'my' | 'all'>('all');

  // Create challenge form
  const [newChallenge, setNewChallenge] = useState({
    name: '',
    description: '',
    type: 'weekly' as 'daily' | 'weekly' | 'monthly' | 'custom',
    target: 10,
    unit: 'hours' as 'hours' | 'sessions' | 'days',
    duration: 7,
    icon: '🎯'
  });

  useEffect(() => {
    fetchChallenges();
  }, [userId]);

  const fetchChallenges = async () => {
    try {
      // Fetch ALL challenges, not just user's
      const snapshot = await db.collection('studyChallenges')
        .orderBy('createdAt', 'desc')
        .get();

      const challengesData: Challenge[] = [];
      
      for (const doc of snapshot.docs) {
        const data = doc.data();
        const challenge: Challenge = {
          id: doc.id,
          name: data.name,
          description: data.description,
          type: data.type,
          target: data.target,
          unit: data.unit,
          startDate: data.startDate.toDate(),
          endDate: data.endDate.toDate(),
          participants: data.participants,
          createdBy: data.createdBy,
          icon: data.icon,
          reward: data.reward
        };

        challengesData.push(challenge);

        // Fetch progress for this challenge
        await fetchChallengeProgress(challenge);
      }

      setChallenges(challengesData);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching challenges:', error);
      setLoading(false);
    }
  };

  const fetchChallengeProgress = async (challenge: Challenge) => {
    try {
      for (const participantId of challenge.participants) {
        // Fetch user's sessions during challenge period
        const sessionsSnapshot = await db.collection('studySessions')
          .where('userId', '==', participantId)
          .get();

        const relevantSessions = sessionsSnapshot.docs.filter(doc => {
          const timestamp = doc.data().timestamp?.toDate();
          return timestamp && timestamp >= challenge.startDate && timestamp <= challenge.endDate;
        });

        let progress = 0;

        if (challenge.unit === 'hours') {
          progress = relevantSessions.reduce((sum, doc) => sum + (doc.data().duration || 0), 0) / 60;
        } else if (challenge.unit === 'sessions') {
          progress = relevantSessions.length;
        } else if (challenge.unit === 'days') {
          const uniqueDays = new Set(
            relevantSessions.map(doc => 
              doc.data().timestamp?.toDate().toISOString().split('T')[0]
            ).filter(Boolean)
          );
          progress = uniqueDays.size;
        }

        // Fetch user name
        const userDoc = await db.collection('users').doc(participantId).get();
        const userData = userDoc.data();

        setUserProgress(prev => new Map(prev).set(`${challenge.id}-${participantId}`, {
          userId: participantId,
          userName: userData?.name || 'Unknown User',
          progress: Math.round(progress * 10) / 10,
          completed: progress >= challenge.target
        }));
      }
    } catch (error) {
      console.error('Error fetching challenge progress:', error);
    }
  };

  const createChallenge = async () => {
    if (!newChallenge.name.trim()) {
      alert('Please enter a challenge name');
      return;
    }

    try {
      const startDate = new Date();
      const endDate = new Date();
      
      if (newChallenge.type === 'daily') {
        endDate.setDate(endDate.getDate() + 1);
      } else if (newChallenge.type === 'weekly') {
        endDate.setDate(endDate.getDate() + 7);
      } else if (newChallenge.type === 'monthly') {
        endDate.setDate(endDate.getDate() + 30);
      } else {
        endDate.setDate(endDate.getDate() + newChallenge.duration);
      }

      await db.collection('studyChallenges').add({
        name: newChallenge.name,
        description: newChallenge.description,
        type: newChallenge.type,
        target: newChallenge.target,
        unit: newChallenge.unit,
        startDate: firebase.firestore.Timestamp.fromDate(startDate),
        endDate: firebase.firestore.Timestamp.fromDate(endDate),
        participants: [userId],
        createdBy: userId,
        icon: newChallenge.icon,
        reward: newChallenge.target * 10, // 10 points per target unit
        createdAt: firebase.firestore.Timestamp.now()
      });

      setShowCreateModal(false);
      setNewChallenge({
        name: '',
        description: '',
        type: 'weekly',
        target: 10,
        unit: 'hours',
        duration: 7,
        icon: '🎯'
      });
      
      fetchChallenges();
    } catch (error) {
      console.error('Error creating challenge:', error);
      alert('Failed to create challenge');
    }
  };

  const joinChallenge = async (challengeId: string) => {
    try {
      await db.collection('studyChallenges').doc(challengeId).update({
        participants: firebase.firestore.FieldValue.arrayUnion(userId)
      });
      
      fetchChallenges();
    } catch (error) {
      console.error('Error joining challenge:', error);
      alert('Failed to join challenge');
    }
  };

  const leaveChallenge = async (challengeId: string) => {
    try {
      await db.collection('studyChallenges').doc(challengeId).update({
        participants: firebase.firestore.FieldValue.arrayRemove(userId)
      });
      
      fetchChallenges();
    } catch (error) {
      console.error('Error leaving challenge:', error);
      alert('Failed to leave challenge');
    }
  };

  const getTimeRemaining = (endDate: Date): string => {
    const now = new Date();
    const diff = endDate.getTime() - now.getTime();
    
    if (diff <= 0) return 'Ended';
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) return `${days}d ${hours}h left`;
    return `${hours}h left`;
  };

  const getChallengeStatus = (challenge: Challenge): 'active' | 'upcoming' | 'ended' => {
    const now = new Date();
    if (now < challenge.startDate) return 'upcoming';
    if (now > challenge.endDate) return 'ended';
    return 'active';
  };

  const getLeaderboard = (challenge: Challenge): UserProgress[] => {
    const participants = challenge.participants.map(participantId => 
      userProgress.get(`${challenge.id}-${participantId}`)
    ).filter(Boolean) as UserProgress[];
    
    return participants.sort((a, b) => b.progress - a.progress);
  };

  const iconOptions = ['🎯', '🏆', '⭐', '🔥', '💪', '🚀', '⚡', '💎', '👑', '🎓'];

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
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
              <span className="text-2xl">🏅</span>
              <span>Study Challenges</span>
            </h3>
            <p className="text-sm text-gray-600 mt-1">Discover and join challenges from the community</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition-colors"
          >
            + Create Challenge
          </button>
        </div>

        {/* View Toggle */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setViewMode('all')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              viewMode === 'all'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            🌍 All Challenges
          </button>
          <button
            onClick={() => setViewMode('my')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              viewMode === 'my'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            ⭐ My Challenges
          </button>
        </div>

        {/* Active Challenges */}
        <div className="space-y-4">
          {(() => {
            const filteredChallenges = viewMode === 'my' 
              ? challenges.filter(c => c.participants.includes(userId))
              : challenges;

            if (filteredChallenges.length === 0) {
              return (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎯</div>
                  <p className="text-gray-600 mb-4">
                    {viewMode === 'my' 
                      ? 'You haven\'t joined any challenges yet' 
                      : 'No challenges available yet'}
                  </p>
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition-colors"
                  >
                    Create Your First Challenge
                  </button>
                </div>
              );
            }

            return filteredChallenges.map(challenge => {
              const status = getChallengeStatus(challenge);
              const myProgress = userProgress.get(`${challenge.id}-${userId}`);
              const leaderboard = getLeaderboard(challenge);
              const isCreator = challenge.createdBy === userId;
              const isParticipant = challenge.participants.includes(userId);

              return (
                <Card
                  key={challenge.id}
                  className={`p-6 cursor-pointer transition-all hover:shadow-lg ${
                    status === 'ended' ? 'opacity-75' : ''
                  }`}
                  onClick={() => setSelectedChallenge(challenge)}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="text-4xl">{challenge.icon}</div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-lg">{challenge.name}</h4>
                        <p className="text-sm text-gray-600">{challenge.description}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        status === 'active' ? 'bg-green-100 text-green-700' :
                        status === 'upcoming' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {status === 'active' ? getTimeRemaining(challenge.endDate) : status.toUpperCase()}
                      </div>
                      {isCreator && (
                        <div className="text-xs text-gray-500 mt-1">Creator</div>
                      )}
                      {!isParticipant && status === 'active' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            joinChallenge(challenge.id);
                          }}
                          className="mt-2 px-3 py-1 bg-green-500 hover:bg-green-600 text-white text-xs font-semibold rounded-full transition-colors"
                        >
                          Join
                        </button>
                      )}
                    </div>
                  </div>

                  {isParticipant && (
                    <div className="mb-4">
                      <div className="flex justify-between text-sm text-gray-600 mb-1">
                        <span>Your Progress</span>
                        <span className="font-semibold">
                          {myProgress?.progress || 0} / {challenge.target} {challenge.unit}
                        </span>
                      </div>
                      <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            myProgress?.completed ? 'bg-green-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${Math.min(((myProgress?.progress || 0) / challenge.target) * 100, 100)}%` }}
                        />
                      </div>
                      {myProgress?.completed && (
                        <div className="text-green-600 text-sm font-semibold mt-1">
                          ✓ Completed! +{challenge.reward} points
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mini Leaderboard */}
                  <div className="flex justify-between items-center">
                    <div className="flex -space-x-2">
                      {leaderboard.slice(0, 3).map((participant, index) => (
                        <div
                          key={participant.userId}
                          className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 border-2 border-white flex items-center justify-center text-white font-bold text-xs"
                          title={participant.userName}
                        >
                          {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                        </div>
                      ))}
                      {challenge.participants.length > 3 && (
                        <div className="w-8 h-8 rounded-full bg-gray-300 border-2 border-white flex items-center justify-center text-gray-600 font-bold text-xs">
                          +{challenge.participants.length - 3}
                        </div>
                      )}
                    </div>
                    <div className="text-sm text-gray-600">
                      {challenge.participants.length} {challenge.participants.length === 1 ? 'participant' : 'participants'}
                    </div>
                  </div>
                </Card>
              );
            });
          })()}
        </div>
      </Card>

      {/* Create Challenge Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 backdrop-blur-sm bg-white/30 flex items-center justify-center z-50 p-4" onClick={() => setShowCreateModal(false)}>
          <Card className="max-w-lg w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Create Study Challenge</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Challenge Icon</label>
                <div className="flex gap-2">
                  {iconOptions.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setNewChallenge({ ...newChallenge, icon })}
                      className={`text-2xl p-2 rounded-lg transition-all ${
                        newChallenge.icon === icon
                          ? 'bg-blue-100 ring-2 ring-blue-500'
                          : 'bg-gray-100 hover:bg-gray-200'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Challenge Name</label>
                <input
                  type="text"
                  value={newChallenge.name}
                  onChange={(e) => setNewChallenge({ ...newChallenge, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., Weekend Study Marathon"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={newChallenge.description}
                  onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Describe your challenge..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Duration</label>
                  <select
                    value={newChallenge.type}
                    onChange={(e) => setNewChallenge({ ...newChallenge, type: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="daily">Daily (1 day)</option>
                    <option value="weekly">Weekly (7 days)</option>
                    <option value="monthly">Monthly (30 days)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
                  <select
                    value={newChallenge.unit}
                    onChange={(e) => setNewChallenge({ ...newChallenge, unit: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="hours">Hours</option>
                    <option value="sessions">Sessions</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Target ({newChallenge.unit})
                </label>
                <input
                  type="number"
                  value={newChallenge.target}
                  onChange={(e) => setNewChallenge({ ...newChallenge, target: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  min="1"
                />
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="text-sm text-blue-700">
                  <strong>Reward:</strong> {newChallenge.target * 10} points for completion
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={createChallenge}
                className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition-colors"
              >
                Create Challenge
              </button>
            </div>
          </Card>
        </div>
      )}

      {/* Challenge Detail Modal */}
      {selectedChallenge && (
        <div className="fixed inset-0 backdrop-blur-sm bg-white/30 flex items-center justify-center z-50 p-4" onClick={() => setSelectedChallenge(null)}>
          <Card className="max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className="text-5xl">{selectedChallenge.icon}</div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">{selectedChallenge.name}</h3>
                  <p className="text-gray-600">{selectedChallenge.description}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedChallenge(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Challenge Info */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{selectedChallenge.target}</div>
                <div className="text-xs text-blue-700">{selectedChallenge.unit}</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{selectedChallenge.reward}</div>
                <div className="text-xs text-green-700">Points</div>
              </div>
              <div className="text-center p-3 bg-purple-50 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">{getTimeRemaining(selectedChallenge.endDate)}</div>
                <div className="text-xs text-purple-700">Remaining</div>
              </div>
            </div>

            {/* Leaderboard */}
            <div className="mb-6">
              <h4 className="font-bold text-gray-900 mb-3">Leaderboard</h4>
              <div className="space-y-2">
                {getLeaderboard(selectedChallenge).map((participant, index) => (
                  <div
                    key={participant.userId}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      participant.userId === userId ? 'bg-blue-50 border-2 border-blue-200' : 'bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900">
                          {participant.userName}
                          {participant.userId === userId && ' (You)'}
                        </div>
                        <div className="text-sm text-gray-600">
                          {participant.progress} / {selectedChallenge.target} {selectedChallenge.unit}
                        </div>
                      </div>
                    </div>
                    {participant.completed && (
                      <div className="text-green-600 font-semibold">✓ Completed</div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              {selectedChallenge.participants.includes(userId) ? (
                <>
                  {selectedChallenge.createdBy === userId ? (
                    <button
                      onClick={() => {
                        leaveChallenge(selectedChallenge.id);
                        setSelectedChallenge(null);
                      }}
                      className="flex-1 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition-colors"
                    >
                      Delete Challenge
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        leaveChallenge(selectedChallenge.id);
                        setSelectedChallenge(null);
                      }}
                      className="flex-1 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-lg transition-colors"
                    >
                      Leave Challenge
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={() => {
                    joinChallenge(selectedChallenge.id);
                    setSelectedChallenge(null);
                  }}
                  className="flex-1 py-2 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-lg transition-colors"
                >
                  Join Challenge
                </button>
              )}
              <button
                onClick={() => setSelectedChallenge(null)}
                className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition-colors"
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

export default StudyChallenges;
