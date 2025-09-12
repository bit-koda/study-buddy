"use client";

import React, { useEffect, useState } from 'react';
import Card from './common/Card';
import { db } from '../firebaseConfig';
import firebase from 'firebase/compat/app';

interface LeaderboardUser {
  id: string;
  name: string;
  avatar?: string;
  studySessions?: number;
  totalStudyHours?: number;
  streak?: number;
  level?: number;
}

enum LeaderboardType {
  Level = 'level',
  Streak = 'streak',
  Hours = 'totalStudyHours'
}

const Leaderboard: React.FC = () => {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaderboardType, setLeaderboardType] = useState<LeaderboardType>(LeaderboardType.Level);
  
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const snapshot = await db.collection('users').get();
        const usersList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data() as LeaderboardUser
        }));
        
        setUsers(usersList);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching users for leaderboard:", error);
        setLoading(false);
      }
    };
    
    fetchUsers();
  }, []);
  
  // Sort users based on leaderboard type
  const sortedUsers = [...users].sort((a, b) => {
    // Handle undefined values by treating them as 0
    const aValue = a[leaderboardType] !== undefined ? Number(a[leaderboardType]) : 0;
    const bValue = b[leaderboardType] !== undefined ? Number(b[leaderboardType]) : 0;
    return bValue - aValue;
  });
  
  // Limit to top 10
  const topUsers = sortedUsers.slice(0, 10);
  
  return (
    <Card>
      <div className="p-6">
        <h2 className="text-xl font-bold text-slate-900">Study Leaderboard</h2>
        <p className="text-slate-500 mt-1">See how you compare with other students</p>
      </div>
      
      <div className="px-6 pb-6">
        {/* Leaderboard Type Selector */}
        <div className="flex space-x-2 mb-4">
          <button
            onClick={() => setLeaderboardType(LeaderboardType.Level)}
            className={`px-3 py-1 rounded-full text-sm ${leaderboardType === LeaderboardType.Level 
              ? 'bg-indigo-100 text-indigo-700' 
              : 'bg-gray-100 text-gray-700'}`}
          >
            By Level
          </button>
          <button
            onClick={() => setLeaderboardType(LeaderboardType.Streak)}
            className={`px-3 py-1 rounded-full text-sm ${leaderboardType === LeaderboardType.Streak 
              ? 'bg-orange-100 text-orange-700' 
              : 'bg-gray-100 text-gray-700'}`}
          >
            By Streak
          </button>
          <button
            onClick={() => setLeaderboardType(LeaderboardType.Hours)}
            className={`px-3 py-1 rounded-full text-sm ${leaderboardType === LeaderboardType.Hours 
              ? 'bg-green-100 text-green-700' 
              : 'bg-gray-100 text-gray-700'}`}
          >
            By Hours
          </button>
        </div>
        
        {loading ? (
          <p className="text-center py-4">Loading leaderboard...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rank</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {leaderboardType === LeaderboardType.Level && 'Level'}
                    {leaderboardType === LeaderboardType.Streak && 'Streak'}
                    {leaderboardType === LeaderboardType.Hours && 'Study Hours'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {topUsers.map((user, index) => (
                  <tr key={user.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {index + 1 === 1 && <span className="text-yellow-500 text-xl">🥇</span>}
                      {index + 1 === 2 && <span className="text-gray-400 text-xl">🥈</span>}
                      {index + 1 === 3 && <span className="text-yellow-600 text-xl">🥉</span>}
                      {index + 1 > 3 && <span className="text-gray-500">{index + 1}</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-8 w-8">
                          <img
                            className="h-8 w-8 rounded-full"
                            src={user.avatar || `https://ui-avatars.com/api/?name=${user.name}`}
                            alt={user.name}
                          />
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900">{user.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {leaderboardType === LeaderboardType.Level && (
                        <div className="flex items-center">
                          <span className="text-sm text-gray-900">{user.level || 1}</span>
                          <span className="ml-1 text-yellow-500">⭐</span>
                        </div>
                      )}
                      {leaderboardType === LeaderboardType.Streak && (
                        <div className="flex items-center">
                          <span className="text-sm text-gray-900">{user.streak || 0}</span>
                          {(user.streak || 0) > 0 && <span className="ml-1 text-orange-500">🔥</span>}
                        </div>
                      )}
                      {leaderboardType === LeaderboardType.Hours && (
                        <div className="flex items-center">
                          <span className="text-sm text-gray-900">{user.totalStudyHours?.toFixed(1) || '0'}</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                
                {topUsers.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-4 text-center text-gray-500">
                      No users found with study data
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
};

export default Leaderboard;