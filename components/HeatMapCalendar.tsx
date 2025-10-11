import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import Card from './common/Card';

interface HeatMapCalendarProps {
  userId: string;
}

interface DayData {
  date: string;
  hours: number;
  sessions: number;
}

const HeatMapCalendar: React.FC<HeatMapCalendarProps> = ({ userId }) => {
  const [heatMapData, setHeatMapData] = useState<DayData[]>([]);
  const [selectedDay, setSelectedDay] = useState<DayData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHeatMapData();
  }, [userId]);

  const fetchHeatMapData = async () => {
    try {
      // Get last 365 days of data
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      const snapshot = await db.collection('studySessions')
        .where('userId', '==', userId)
        .get();

      // Group sessions by date
      const dateMap = new Map<string, { hours: number; sessions: number }>();
      
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.timestamp) {
          const date = data.timestamp.toDate().toISOString().split('T')[0];
          const hours = (data.duration || 0) / 60;
          
          if (dateMap.has(date)) {
            const existing = dateMap.get(date)!;
            dateMap.set(date, {
              hours: existing.hours + hours,
              sessions: existing.sessions + 1
            });
          } else {
            dateMap.set(date, { hours, sessions: 1 });
          }
        }
      });

      // Convert to array and fill missing dates
      const result: DayData[] = [];
      const today = new Date();
      
      for (let i = 364; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        const data = dateMap.get(dateStr) || { hours: 0, sessions: 0 };
        
        result.push({
          date: dateStr,
          hours: Math.round(data.hours * 10) / 10,
          sessions: data.sessions
        });
      }

      setHeatMapData(result);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching heat map data:', error);
      setLoading(false);
    }
  };

  const getIntensityColor = (hours: number) => {
    if (hours === 0) return 'bg-gray-100';
    if (hours < 0.5) return 'bg-green-200';
    if (hours < 1) return 'bg-green-300';
    if (hours < 2) return 'bg-green-400';
    if (hours < 3) return 'bg-green-500';
    return 'bg-green-600';
  };

  const getIntensityLabel = (hours: number) => {
    if (hours === 0) return 'No activity';
    if (hours < 0.5) return 'Light';
    if (hours < 1) return 'Moderate';
    if (hours < 2) return 'Good';
    if (hours < 3) return 'Great';
    return 'Excellent';
  };

  // Group by weeks
  const weeks: DayData[][] = [];
  let currentWeek: DayData[] = [];
  
  // Pad beginning to start on Sunday
  const firstDate = heatMapData[0] ? new Date(heatMapData[0].date) : new Date();
  const firstDayOfWeek = firstDate.getDay();
  
  for (let i = 0; i < firstDayOfWeek; i++) {
    currentWeek.push({ date: '', hours: 0, sessions: 0 });
  }

  heatMapData.forEach((day, index) => {
    currentWeek.push(day);
    
    if (currentWeek.length === 7) {
      weeks.push([...currentWeek]);
      currentWeek = [];
    }
  });

  // Pad last week
  while (currentWeek.length < 7 && currentWeek.length > 0) {
    currentWeek.push({ date: '', hours: 0, sessions: 0 });
  }
  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Calculate stats
  const totalHours = heatMapData.reduce((sum, day) => sum + day.hours, 0);
  const activeDays = heatMapData.filter(day => day.hours > 0).length;
  const currentStreak = calculateStreak(heatMapData);
  const longestStreak = calculateLongestStreak(heatMapData);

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
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2 mb-2">
          <span className="text-2xl">📅</span>
          <span>Study Activity</span>
        </h3>
        <p className="text-sm text-gray-600">Your study consistency over the past year</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="text-center p-3 bg-blue-50 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">{totalHours.toFixed(0)}</div>
          <div className="text-xs text-blue-700 font-medium">Total Hours</div>
        </div>
        <div className="text-center p-3 bg-green-50 rounded-lg">
          <div className="text-2xl font-bold text-green-600">{activeDays}</div>
          <div className="text-xs text-green-700 font-medium">Active Days</div>
        </div>
        <div className="text-center p-3 bg-orange-50 rounded-lg">
          <div className="text-2xl font-bold text-orange-600">{currentStreak}</div>
          <div className="text-xs text-orange-700 font-medium">Current Streak</div>
        </div>
        <div className="text-center p-3 bg-purple-50 rounded-lg">
          <div className="text-2xl font-bold text-purple-600">{longestStreak}</div>
          <div className="text-xs text-purple-700 font-medium">Longest Streak</div>
        </div>
      </div>

      {/* Calendar */}
      <div className="overflow-x-auto">
        <div className="inline-block min-w-full">
          {/* Month labels */}
          <div className="flex mb-2 ml-8">
            {weeks.map((week, weekIndex) => {
              const firstDay = week.find(d => d.date);
              if (firstDay) {
                const date = new Date(firstDay.date);
                const isFirstWeekOfMonth = date.getDate() <= 7;
                if (isFirstWeekOfMonth) {
                  return (
                    <div key={weekIndex} className="text-xs text-gray-500" style={{ width: '12px', marginRight: '2px' }}>
                      {months[date.getMonth()].slice(0, 3)}
                    </div>
                  );
                }
              }
              return <div key={weekIndex} style={{ width: '12px', marginRight: '2px' }}></div>;
            })}
          </div>

          <div className="flex">
            {/* Day labels */}
            <div className="flex flex-col mr-2">
              {['Mon', 'Wed', 'Fri'].map((day, index) => (
                <div key={day} className="text-xs text-gray-500 h-3 mb-0.5" style={{ lineHeight: index === 0 ? '16px' : index === 1 ? '28px' : '16px' }}>
                  {day}
                </div>
              ))}
            </div>

            {/* Heat map grid */}
            <div className="flex gap-0.5">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col gap-0.5">
                  {week.map((day, dayIndex) => (
                    <div
                      key={`${weekIndex}-${dayIndex}`}
                      className={`w-3 h-3 rounded-sm cursor-pointer transition-all hover:ring-2 hover:ring-blue-400 ${
                        day.date ? getIntensityColor(day.hours) : 'bg-transparent'
                      }`}
                      title={day.date ? `${day.date}: ${day.hours.toFixed(1)} hours, ${day.sessions} sessions` : ''}
                      onClick={() => day.date && setSelectedDay(day)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-end gap-2 mt-4 text-xs text-gray-600">
            <span>Less</span>
            <div className="flex gap-1">
              <div className="w-3 h-3 bg-gray-100 rounded-sm"></div>
              <div className="w-3 h-3 bg-green-200 rounded-sm"></div>
              <div className="w-3 h-3 bg-green-300 rounded-sm"></div>
              <div className="w-3 h-3 bg-green-400 rounded-sm"></div>
              <div className="w-3 h-3 bg-green-500 rounded-sm"></div>
              <div className="w-3 h-3 bg-green-600 rounded-sm"></div>
            </div>
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Selected day details */}
      {selectedDay && (
        <div className="mt-6 p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
          <div className="flex justify-between items-start">
            <div>
              <h4 className="font-bold text-gray-900">
                {new Date(selectedDay.date).toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </h4>
              <div className="mt-2 space-y-1">
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Study Time:</span> {selectedDay.hours.toFixed(1)} hours
                </p>
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Sessions:</span> {selectedDay.sessions}
                </p>
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Intensity:</span> {getIntensityLabel(selectedDay.hours)}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSelectedDay(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </Card>
  );
};

// Calculate current streak
function calculateStreak(data: DayData[]): number {
  let streak = 0;
  const today = new Date().toISOString().split('T')[0];
  
  // Start from today and go backwards
  for (let i = data.length - 1; i >= 0; i--) {
    if (data[i].date > today) continue; // Skip future dates
    
    if (data[i].hours > 0) {
      streak++;
    } else {
      break;
    }
  }
  
  return streak;
}

// Calculate longest streak
function calculateLongestStreak(data: DayData[]): number {
  let longestStreak = 0;
  let currentStreak = 0;
  
  data.forEach(day => {
    if (day.hours > 0) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  });
  
  return longestStreak;
}

export default HeatMapCalendar;
