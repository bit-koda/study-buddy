import React, { useState, useEffect, useRef } from 'react';
import { db } from '../firebaseConfig';
import firebase from 'firebase/compat/app';
import Card from './common/Card';
import { Bar } from 'react-chartjs-2';
import { Chart, registerables } from 'chart.js';
import { generateStudyInsights } from '../services/studyReportService';
import { createTestStudySessions } from '../utils/testData';

// Add print stylesheet
const printStyles = `
  @media print {
    body * {
      visibility: hidden;
    }
    #study-report-container, 
    #study-report-container * {
      visibility: visible;
    }
    #study-report-container {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
    }
    .print-hide {
      display: none !important;
    }
    .card-print {
      break-inside: avoid;
      margin-bottom: 20px;
      border: 1px solid #eee;
      padding: 15px;
      page-break-inside: avoid;
    }
    h1 {
      font-size: 24px;
      margin-top: 20px;
    }
    h3 {
      font-size: 16px;
      margin-top: 15px;
    }
    .chart-container {
      height: 300px;
      page-break-inside: avoid;
    }
    .achievements-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 15px;
    }
    .achievement-card {
      break-inside: avoid;
      page-break-inside: avoid;
    }
  }
`;

// Register ChartJS components
Chart.register(...registerables);

interface StudyProgressReportProps {
  userId: string;
}

interface StudySession {
  id: string;
  userId: string;
  duration: number; // in minutes
  subject: string;
  notes: string;
  timestamp: firebase.firestore.Timestamp;
}

interface StudyMetrics {
  totalSessions: number;
  totalHours: number;
  averageSessionLength: number;
  topSubjects: Array<{subject: string, hours: number}>;
  weeklyDistribution: Array<{day: string, hours: number}>;
  monthlyProgress: Array<{month: string, hours: number}>;
  streak: number;
  achievements: Array<{name: string, earned: boolean, progress: number}>;
}

const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const StudyProgressReport: React.FC<StudyProgressReportProps> = ({ userId }) => {
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [metrics, setMetrics] = useState<StudyMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAIInsights, setLoadingAIInsights] = useState(false);
  const [aiInsights, setAIInsights] = useState<string>('');
  const [reportPeriod, setReportPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [creatingTestData, setCreatingTestData] = useState(false);

  useEffect(() => {
    const fetchStudySessions = async () => {
      try {
        setLoading(true);
        
        // Get current date and date for specified period back
        const now = new Date();
        let startDate = new Date();
        
        if (reportPeriod === 'week') {
          startDate.setDate(now.getDate() - 7);
        } else if (reportPeriod === 'month') {
          startDate.setMonth(now.getMonth() - 1);
        } else {
          startDate.setFullYear(now.getFullYear() - 1);
        }
        
        // Fetch all study sessions for this user and filter client-side
        // This avoids the need for a composite index
        const sessionsSnapshot = await db.collection('studySessions')
          .where('userId', '==', userId)
          .get();
          
        const allSessions = sessionsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data() as StudySession
        }));
        
        // Filter client-side based on the timestamp
        const startTimestamp = firebase.firestore.Timestamp.fromDate(startDate);
        const filteredSessions = allSessions.filter(session => 
          session.timestamp && session.timestamp.toMillis() >= startTimestamp.toMillis()
        );
        
        // Sort by timestamp (descending)
        filteredSessions.sort((a, b) => b.timestamp.toMillis() - a.timestamp.toMillis());
        
        setStudySessions(filteredSessions);
        
        // Calculate metrics
        calculateMetrics(filteredSessions);
        
      } catch (error) {
        console.error('Error fetching study sessions:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchStudySessions();
  }, [userId, reportPeriod]);
  
  // Calculate study metrics from sessions data
  const calculateMetrics = (sessions: StudySession[]) => {
    if (!sessions.length) {
      setMetrics(null);
      return;
    }
    
    // Total sessions
    const totalSessions = sessions.length;
    
    // Total hours
    const totalMinutes = sessions.reduce((total, session) => total + session.duration, 0);
    const totalHours = Math.round(totalMinutes / 60 * 10) / 10; // Round to 1 decimal
    
    // Average session length (in minutes)
    const averageSessionLength = Math.round(totalMinutes / totalSessions);
    
    // Top subjects by hours studied
    const subjectMap = new Map<string, number>();
    sessions.forEach(session => {
      const subject = session.subject || 'Unspecified';
      const hours = session.duration / 60;
      subjectMap.set(subject, (subjectMap.get(subject) || 0) + hours);
    });
    
    const topSubjects = Array.from(subjectMap.entries())
      .map(([subject, hours]) => ({
        subject,
        hours: Math.round(hours * 10) / 10 // Round to 1 decimal
      }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 5);
    
    // Weekly distribution
    const weeklyData = new Array(7).fill(0);
    sessions.forEach(session => {
      const day = session.timestamp.toDate().getDay();
      weeklyData[day] += session.duration / 60;
    });
    
    const weeklyDistribution = weeklyData.map((hours, index) => ({
      day: daysOfWeek[index],
      hours: Math.round(hours * 10) / 10
    }));
    
    // Monthly progress
    const monthlyData = new Array(12).fill(0);
    sessions.forEach(session => {
      const month = session.timestamp.toDate().getMonth();
      monthlyData[month] += session.duration / 60;
    });
    
    const monthlyProgress = monthlyData.map((hours, index) => ({
      month: months[index],
      hours: Math.round(hours * 10) / 10
    })).filter(m => m.hours > 0);
    
    // Calculate streak
    // For simplicity, we'll count consecutive days with study sessions
    let streak = 0;
    let currentStreak = 0;
    
    // Group sessions by date
    const dateMap = new Map<string, StudySession[]>();
    sessions.forEach(session => {
      const date = session.timestamp.toDate().toDateString();
      if (!dateMap.has(date)) {
        dateMap.set(date, []);
      }
      dateMap.get(date)?.push(session);
    });
    
    // Check for consecutive days
    const today = new Date().toDateString();
    let checkDate = new Date();
    
    // Start checking from today backward
    while (true) {
      const dateString = checkDate.toDateString();
      if (dateMap.has(dateString)) {
        currentStreak++;
      } else {
        break;
      }
      
      checkDate.setDate(checkDate.getDate() - 1);
    }
    
    streak = currentStreak;
    
    // Generate some achievements based on data
    const achievements = [
      {
        name: 'Study Starter',
        earned: totalSessions >= 1,
        progress: Math.min(totalSessions, 1)
      },
      {
        name: 'Consistent Learner',
        earned: streak >= 3,
        progress: Math.min(streak / 3, 1)
      },
      {
        name: 'Subject Master',
        earned: topSubjects.some(s => s.hours >= 10),
        progress: Math.min(topSubjects[0]?.hours / 10 || 0, 1)
      },
      {
        name: 'Hour Champion',
        earned: totalHours >= 20,
        progress: Math.min(totalHours / 20, 1)
      },
      {
        name: 'Diverse Learner',
        earned: topSubjects.length >= 3,
        progress: Math.min(topSubjects.length / 3, 1)
      }
    ];
    
    setMetrics({
      totalSessions,
      totalHours,
      averageSessionLength,
      topSubjects,
      weeklyDistribution,
      monthlyProgress,
      streak,
      achievements
    });
    
    // Generate AI insights when metrics are calculated
    generateAIInsights(totalSessions, totalHours, averageSessionLength, topSubjects, weeklyDistribution, streak);
  };
  
  // Generate AI insights based on study data
  const generateAIInsights = async (
    totalSessions: number,
    totalHours: number,
    averageSessionLength: number,
    topSubjects: Array<{subject: string, hours: number}>,
    weeklyDistribution: Array<{day: string, hours: number}>,
    streak: number
  ) => {
    setLoadingAIInsights(true);
    
    try {
      const studyData = {
        totalSessions,
        totalHours,
        averageSessionLength,
        topSubjects,
        weeklyDistribution,
        streak
      };
      
      const insights = await generateStudyInsights(studyData);
      setAIInsights(insights);
    } catch (error) {
      console.error('Error generating AI insights:', error);
      setAIInsights("Unable to generate AI insights at this time.");
    } finally {
      setLoadingAIInsights(false);
    }
  };
  
  // Removed PDF generation function as we only need print functionality
  
  // Render chart components
  const renderWeeklyChart = () => {
    if (!metrics) return null;
    
    const data = {
      labels: metrics.weeklyDistribution.map(d => d.day),
      datasets: [
        {
          label: 'Hours Studied',
          data: metrics.weeklyDistribution.map(d => d.hours),
          backgroundColor: 'rgba(79, 70, 229, 0.8)',
          borderColor: 'rgba(79, 70, 229, 1)',
          borderWidth: 1,
        },
      ],
    };
    
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: 'Hours',
          },
        },
      },
    };
    
    return (
      <div className="h-64">
        <Bar data={data} options={options} />
      </div>
    );
  };
  
  const renderSubjectsChart = () => {
    if (!metrics || !metrics.topSubjects.length) return null;
    
    const data = {
      labels: metrics.topSubjects.map(s => s.subject),
      datasets: [
        {
          label: 'Hours Studied',
          data: metrics.topSubjects.map(s => s.hours),
          backgroundColor: [
            'rgba(79, 70, 229, 0.8)',
            'rgba(59, 130, 246, 0.8)',
            'rgba(16, 185, 129, 0.8)',
            'rgba(245, 158, 11, 0.8)',
            'rgba(239, 68, 68, 0.8)',
          ],
          borderWidth: 1,
        },
      ],
    };
    
    const options = {
      responsive: true,
      maintainAspectRatio: false,
    };
    
    return (
      <div className="h-64">
        <Bar data={data} options={options} />
      </div>
    );
  };
  
  // Render achievements
  const renderAchievements = () => {
    if (!metrics) return null;
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.achievements.map((achievement, index) => (
          <div key={index} className={`p-4 rounded-lg border achievement-card ${achievement.earned ? 'border-green-500 bg-green-50' : 'border-gray-300 bg-gray-50'}`}>
            <h3 className="font-bold text-lg">{achievement.name}</h3>
            <div className="mt-2 w-full bg-gray-200 rounded-full h-2.5">
              <div 
                className={`h-2.5 rounded-full ${achievement.earned ? 'bg-green-600' : 'bg-blue-600'}`} 
                style={{ width: `${achievement.progress * 100}%` }}
              ></div>
            </div>
            <p className="mt-2 text-sm text-gray-600">
              {achievement.earned 
                ? 'Achievement earned!' 
                : `Progress: ${Math.round(achievement.progress * 100)}%`}
            </p>
          </div>
        ))}
      </div>
    );
  };

  // Handle creating test data for demonstration
  const handleCreateTestData = async () => {
    if (!userId) return;
    
    setCreatingTestData(true);
    try {
      await createTestStudySessions(userId);
      
      // Refresh data
      setLoading(true);
      const now = new Date();
      let startDate = new Date();
      
      if (reportPeriod === 'week') {
        startDate.setDate(now.getDate() - 7);
      } else if (reportPeriod === 'month') {
        startDate.setMonth(now.getMonth() - 1);
      } else {
        startDate.setFullYear(now.getFullYear() - 1);
      }
      
      // Fetch all sessions and filter client-side
      const sessionsSnapshot = await db.collection('studySessions')
        .where('userId', '==', userId)
        .get();
        
      const allSessions = sessionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data() as StudySession
      }));
      
      // Filter and sort client-side
      const startTimestamp = firebase.firestore.Timestamp.fromDate(startDate);
      const filteredSessions = allSessions.filter(session => 
        session.timestamp && session.timestamp.toMillis() >= startTimestamp.toMillis()
      );
      
      // Sort by timestamp (descending)
      filteredSessions.sort((a, b) => b.timestamp.toMillis() - a.timestamp.toMillis());
      
      setStudySessions(filteredSessions);
      calculateMetrics(filteredSessions);
    } catch (error) {
      console.error('Error creating test data:', error);
    } finally {
      setCreatingTestData(false);
      setLoading(false);
    }
  };


  // Inject the print styles
  useEffect(() => {
    // Add print styles
    const style = document.createElement('style');
    style.innerHTML = printStyles;
    document.head.appendChild(style);
    
    // Cleanup
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return (
    <div id="study-report-container" className="max-w-6xl mx-auto">
      <style jsx>{printStyles}</style>
      <div className="flex justify-between items-center mb-6 print-hide">
        <div>
          <h1 className="text-2xl font-bold">Study Progress Report</h1>
          <p className="text-slate-500">Analyze your study habits and progress</p>
        </div>
        <div className="flex space-x-2">
          <select
            value={reportPeriod}
            onChange={(e) => setReportPeriod(e.target.value as 'week' | 'month' | 'year')}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="week">Past Week</option>
            <option value="month">Past Month</option>
            <option value="year">Past Year</option>
          </select>
          <button
            onClick={() => window.print()}
            disabled={!metrics}
            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center print:hidden"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path>
            </svg>
            Print Report
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10">
          <svg className="animate-spin h-10 w-10 text-indigo-600 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="mt-4 text-lg text-slate-600">Loading your study data...</p>
        </div>
      ) : !metrics ? (
        <Card>
          <div className="p-6 text-center card-print">
            <svg className="w-16 h-16 mx-auto text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
            </svg>
            <h2 className="mt-4 text-xl font-bold text-slate-700">No study data available</h2>
            <p className="mt-2 text-slate-500">
              Start logging your study sessions to see progress analytics and personalized insights.
            </p>
            <button
              onClick={handleCreateTestData}
              disabled={creatingTestData}
              className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center mx-auto"
            >
              {creatingTestData ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Creating test data...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                  </svg>
                  Create Test Data
                </>
              )}
            </button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Summary Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 card-print">
            <h2 className="col-span-full text-xl font-bold text-slate-800 mb-4">Summary Statistics</h2>
            <Card>
              <div className="p-6">
                <h3 className="text-sm font-medium text-slate-500">Total Study Sessions</h3>
                <p className="text-3xl font-bold text-slate-800 mt-2">{metrics.totalSessions}</p>
              </div>
            </Card>
            <Card>
              <div className="p-6">
                <h3 className="text-sm font-medium text-slate-500">Total Study Hours</h3>
                <p className="text-3xl font-bold text-slate-800 mt-2">{metrics.totalHours}</p>
              </div>
            </Card>
            <Card>
              <div className="p-6">
                <h3 className="text-sm font-medium text-slate-500">Average Session Length</h3>
                <p className="text-3xl font-bold text-slate-800 mt-2">{metrics.averageSessionLength} min</p>
              </div>
            </Card>
            <Card>
              <div className="p-6">
                <h3 className="text-sm font-medium text-slate-500">Current Streak</h3>
                <p className="text-3xl font-bold text-slate-800 mt-2">{metrics.streak} days</p>
              </div>
            </Card>
          </div>
          
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <div className="p-6 card-print">
                <h3 className="text-lg font-bold mb-4">Weekly Study Distribution</h3>
                <div className="chart-container">
                  {renderWeeklyChart()}
                </div>
              </div>
            </Card>
            <Card>
              <div className="p-6 card-print">
                <h3 className="text-lg font-bold mb-4">Subject Breakdown</h3>
                {metrics.topSubjects.length > 0 ? (
                  <div className="chart-container">
                    {renderSubjectsChart()}
                  </div>
                ) : (
                  <p className="text-center py-10 text-slate-500">No subject data available</p>
                )}
              </div>
            </Card>
          </div>
          
          {/* Achievements */}
          <Card>
            <div className="p-6 card-print">
              <h3 className="text-lg font-bold mb-4">Study Achievements</h3>
              <div className="achievements-grid">
                {renderAchievements()}
              </div>
            </div>
          </Card>
          
          {/* AI Insights */}
          <Card>
            <div className="p-6 card-print">
              <h3 className="text-lg font-bold mb-4">AI Learning Insights</h3>
              {loadingAIInsights ? (
                <div className="text-center py-10">
                  <svg className="animate-spin h-8 w-8 text-indigo-600 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <p className="mt-4 text-slate-600">Generating AI insights...</p>
                </div>
              ) : (
                <div className="bg-indigo-50 p-4 rounded-lg">
                  {aiInsights.split('\n\n').map((insight, index) => (
                    <div key={index} className="mb-4 last:mb-0">
                      <p className="text-slate-700 leading-relaxed">
                        <span className="font-semibold">Insight {index + 1}: </span>
                        {insight}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
          
          {/* Recent Study Sessions */}
          <Card>
            <div className="p-6 card-print">
              <h3 className="text-lg font-bold mb-4">Recent Study Sessions</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Duration</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {studySessions.slice(0, 5).map((session) => (
                      <tr key={session.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {session.timestamp.toDate().toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {session.subject || 'Unspecified'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {session.duration} min
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                          {session.notes || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {studySessions.length > 5 && (
                  <div className="mt-4 text-center">
                    <p className="text-sm text-gray-500">
                      Showing 5 of {studySessions.length} sessions
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default StudyProgressReport;