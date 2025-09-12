"use client";

import React from 'react';
import Card from './common/Card';

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: Date;
  progress?: number;
  maxProgress?: number;
}

interface AchievementsProps {
  studySessions?: number;
  totalStudyHours?: number;
  streak?: number;
  level?: number;
}

const Achievements: React.FC<AchievementsProps> = ({ 
  studySessions = 0, 
  totalStudyHours = 0, 
  streak = 0, 
  level = 1 
}) => {
  // Define all possible achievements
  const allAchievements: Achievement[] = [
    {
      id: 'first_session',
      title: 'First Steps',
      description: 'Complete your first study session',
      icon: '📚',
      progress: studySessions,
      maxProgress: 1
    },
    {
      id: 'persistent',
      title: 'Getting Persistent',
      description: 'Complete 10 study sessions',
      icon: '🔄',
      progress: studySessions,
      maxProgress: 10
    },
    {
      id: 'dedicated',
      title: 'Dedicated Scholar',
      description: 'Complete 50 study sessions',
      icon: '🧠',
      progress: studySessions,
      maxProgress: 50
    },
    {
      id: 'marathon',
      title: 'Study Marathon',
      description: 'Reach 24 hours of total study time',
      icon: '⏱️',
      progress: totalStudyHours,
      maxProgress: 24
    },
    {
      id: 'semester',
      title: 'Semester Champion',
      description: 'Reach 100 hours of total study time',
      icon: '🏆',
      progress: totalStudyHours,
      maxProgress: 100
    },
    {
      id: 'streak_3',
      title: 'Momentum Builder',
      description: 'Maintain a 3-day study streak',
      icon: '🔥',
      progress: streak,
      maxProgress: 3
    },
    {
      id: 'streak_7',
      title: 'Weekly Warrior',
      description: 'Maintain a 7-day study streak',
      icon: '🔥🔥',
      progress: streak,
      maxProgress: 7
    },
    {
      id: 'level_5',
      title: 'Rising Star',
      description: 'Reach study level 5',
      icon: '⭐',
      progress: level,
      maxProgress: 5
    },
    {
      id: 'level_10',
      title: 'Study Master',
      description: 'Reach study level 10',
      icon: '🌟',
      progress: level,
      maxProgress: 10
    }
  ];

  // Calculate which achievements are unlocked
  const achievements = allAchievements.map(achievement => {
    // Handle undefined or null values by treating them as 0
    const progress = achievement.progress !== undefined ? Number(achievement.progress) : 0;
    const maxProgress = achievement.maxProgress !== undefined ? Number(achievement.maxProgress) : 1;
    const isUnlocked = progress >= maxProgress;
    
    return {
      ...achievement,
      progress,
      maxProgress,
      unlockedAt: isUnlocked ? new Date() : undefined
    };
  });

  return (
    <Card>
      <div className="p-6">
        <h2 className="text-xl font-bold text-slate-900">Achievements</h2>
        <p className="text-slate-500 mt-1">Track your learning milestones</p>
      </div>
      
      <div className="px-6 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {achievements.map(achievement => {
            const isUnlocked = !!achievement.unlockedAt;
            const progressPercent = Math.min(100, Math.round(((achievement.progress || 0) / (achievement.maxProgress || 1)) * 100));
            
            return (
              <div 
                key={achievement.id} 
                className={`border rounded-lg p-4 ${isUnlocked ? 'bg-yellow-50 border-yellow-200' : 'bg-gray-50 border-gray-200'}`}
              >
                <div className="flex items-center mb-2">
                  <span className="text-2xl mr-2">{achievement.icon}</span>
                  <div>
                    <h3 className={`font-bold ${isUnlocked ? 'text-yellow-700' : 'text-gray-500'}`}>{achievement.title}</h3>
                    <p className="text-xs text-gray-500">{achievement.description}</p>
                  </div>
                </div>
                
                <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
                  <div 
                    className={`h-2 rounded-full ${isUnlocked ? 'bg-yellow-500' : 'bg-blue-500'}`}
                    style={{ width: `${progressPercent}%` }}
                  ></div>
                </div>
                
                <div className="flex justify-between text-xs text-gray-500">
                  <span>{achievement.progress || 0} / {achievement.maxProgress}</span>
                  <span>{progressPercent}%</span>
                </div>
                
                {isUnlocked && (
                  <div className="mt-2 text-center">
                    <span className="inline-block px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">
                      Unlocked!
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
};

export default Achievements;