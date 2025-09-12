"use client";

import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import Card from './common/Card';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

interface StudySession {
  id: string;
  userId: string;
  duration: number; // in minutes
  subject?: string;
  notes?: string;
  timestamp: firebase.firestore.Timestamp;
}

interface StudyHistoryProps {
  userId: string;
}

const StudyHistory: React.FC<StudyHistoryProps> = ({ userId }) => {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [weeklyStats, setWeeklyStats] = useState<{day: string; hours: number}[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  
  useEffect(() => {
    if (!userId) return;
    
    // Fetch the study sessions
    const fetchSessions = async () => {
      try {
        console.log('Fetching study sessions for user:', userId);
        const sessionsRef = db.collection('studySessions')
          .where('userId', '==', userId);
          
        const snapshot = await sessionsRef.get();
        console.log('Found study sessions:', snapshot.size);
        
        const sessionsList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data() as StudySession
        }));
        
        // Sort client-side instead of using orderBy to avoid Firestore index requirement
        sessionsList.sort((a, b) => {
          const aTime = a.timestamp?.toDate?.() || new Date();
          const bTime = b.timestamp?.toDate?.() || new Date();
          return bTime.getTime() - aTime.getTime(); // Descending order (newest first)
        });
        
        setSessions(sessionsList);
        
        // Calculate weekly stats
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const weekStats = days.map(day => ({ day, hours: 0 }));
        let total = 0;
        
        // Handle potentially empty session list gracefully
        if (sessionsList.length > 0) {
          console.log('Processing study sessions for weekly stats');
          sessionsList.forEach(session => {
            const date = session.timestamp?.toDate?.();
            if (date) {
              const dayOfWeek = date.getDay();
              const hours = session.duration / 60;
              weekStats[dayOfWeek].hours += hours;
              total += hours;
            }
          });
        }
        
        console.log('Weekly stats:', weekStats);
        console.log('Total hours:', total);
        
        setWeeklyStats(weekStats);
        setTotalHours(total);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching study sessions:", error);
        setLoading(false);
      }
    };
    
    fetchSessions();
  }, [userId]);
  
  // Function to format date
  const formatDate = (timestamp: firebase.firestore.Timestamp) => {
    const date = timestamp.toDate();
    return date.toLocaleDateString(undefined, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };
  
  return (
    <Card>
      <div className="p-6">
        <h2 className="text-xl font-bold text-slate-900">Study History</h2>
        <p className="text-slate-500 mt-1">Track your study sessions over time</p>
      </div>
      
      {loading ? (
        <div className="px-6 pb-6 flex justify-center">
          <p>Loading study history...</p>
        </div>
      ) : (
        <div className="px-6 pb-6">
          {/* Weekly Distribution Chart */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-slate-700 mb-2">Weekly Distribution</h3>
            {sessions.length > 0 ? (
              <div className="h-64 flex flex-col">
                <div className="flex-1 p-2 bg-white rounded-lg border border-slate-200">
                  <div className="relative h-full flex flex-col justify-between">
                    {/* Y-axis labels */}
                    <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-slate-400 pr-1">
                      {[100, 75, 50, 25, 0].map((percent) => (
                        <div key={percent} style={{transform: 'translateY(-50%)'}}>{percent}%</div>
                      ))}
                    </div>
                    
                    {/* Horizontal grid lines */}
                    <div className="ml-6 flex-1 flex flex-col justify-between">
                      {[100, 75, 50, 25, 0].map((percent) => (
                        <div key={percent} className="border-t border-slate-100 w-full h-0"></div>
                      ))}
                    </div>
                    
                    {/* Bars */}
                    <div className="absolute bottom-0 right-0 left-6 h-full flex justify-between items-end px-2">
                      {weeklyStats.map((day, index) => {
                        const maxHours = Math.max(...weeklyStats.map(d => d.hours), 0.1);
                        const heightPercent = day.hours > 0 
                          ? (day.hours / maxHours) * 95 // Use 95% as max to leave space for labels
                          : 0;
                        
                        return (
                          <div key={index} className="flex flex-col items-center justify-end h-full" style={{width: '12%'}}>
                            <div 
                              className={`w-full rounded-t-md shadow-sm hover:opacity-90 transition-opacity ${day.hours > 0 ? 'bg-indigo-500' : 'bg-gray-100'}`}
                              style={{ 
                                height: `${heightPercent > 0 ? Math.max(heightPercent, 5) : 0}%`,
                                transition: 'height 0.5s ease-in-out'
                              }}
                            ></div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                
                {/* X-axis labels */}
                <div className="flex justify-between px-2 mt-2 ml-6">
                  {weeklyStats.map((day, index) => (
                    <div key={index} className="flex flex-col items-center" style={{width: '12%'}}>
                      <div className="text-xs font-medium">{day.day.substring(0, 3)}</div>
                      <div className="text-xs text-slate-500">{day.hours.toFixed(1)}h</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center bg-slate-50 rounded-lg">
                <div className="text-center p-4">
                  <p className="text-slate-500 mb-2">No study data recorded yet</p>
                  <p className="text-sm text-slate-400 mb-4">Log your study sessions to see your weekly distribution</p>
                  <div className="text-center">
                    <p className="text-sm font-medium text-indigo-600">Try it now!</p>
                    <p className="text-xs text-slate-500 mt-1">Use the study tracker button (📚) in the bottom right corner of the Partner Finder page</p>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          {/* Summary */}
          <div className="mb-6 bg-slate-50 p-4 rounded-lg">
            <h3 className="text-sm font-medium text-slate-700 mb-2">Summary</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500">Total Sessions</p>
                <p className="text-xl font-bold">{sessions.length}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Hours</p>
                <p className="text-xl font-bold">{totalHours.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Avg. Session Length</p>
                <p className="text-xl font-bold">
                  {sessions.length > 0 ? (totalHours / sessions.length * 60).toFixed(0) : 0} min
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Most Active Day</p>
                <p className="text-xl font-bold">
                  {weeklyStats.length > 0 
                    ? weeklyStats.reduce((prev, current) => (prev.hours > current.hours) ? prev : current, weeklyStats[0]).day.substring(0, 3)
                    : 'None'}
                </p>
              </div>
            </div>
          </div>
          
          {/* Recent Sessions */}
          <div>
            <h3 className="text-sm font-medium text-slate-700 mb-2">Recent Sessions</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {sessions.slice(0, 10).map(session => (
                <div key={session.id} className="p-3 bg-white border border-slate-200 rounded-lg">
                  <div className="flex justify-between">
                    <span className="text-sm font-medium">{formatDate(session.timestamp)}</span>
                    <span className="text-sm text-slate-500">{session.duration} min</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 flex justify-between">
                    <span>{session.subject || 'General Study'}</span>
                    <span>{(session.duration / 60).toFixed(1)} hours</span>
                  </div>
                  {session.notes && (
                    <p className="mt-1 text-xs text-slate-500 italic">{session.notes}</p>
                  )}
                </div>
              ))}
              
              {sessions.length === 0 && (
                <p className="text-sm text-slate-500">No study sessions recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default StudyHistory;