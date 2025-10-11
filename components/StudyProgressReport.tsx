import React, { useState, useEffect, useRef } from 'react';
import { db } from '../firebaseConfig';
import firebase from 'firebase/compat/app';
import Card from './common/Card';
import QuickActions from './QuickActions';
import UserPoints from './UserPoints';
import HeatMapCalendar from './HeatMapCalendar';
import { Bar, Line } from 'react-chartjs-2';
import { Chart, registerables } from 'chart.js';
import { generateStudyInsights } from '../services/studyReportService';
import { createTestStudySessions } from '../utils/testData';
import { createNotification } from '../utils/notificationUtils';
import { predictStudyProgress, formatPrediction } from '../utils/regressionModel';
import type { RegressionPrediction } from '../utils/regressionModel';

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
  onNavigate?: (view: string) => void;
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

interface StudyGoal {
  id?: string;
  userId: string;
  targetHours: number;
  targetSessions: number;
  deadline: firebase.firestore.Timestamp;
  createdAt: firebase.firestore.Timestamp;
  completed: boolean;
}

const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const StudyProgressReport: React.FC<StudyProgressReportProps> = ({ userId, onNavigate }) => {
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [metrics, setMetrics] = useState<StudyMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAIInsights, setLoadingAIInsights] = useState(false);
  const [aiInsights, setAIInsights] = useState<string>('');
  const [reportPeriod, setReportPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [creatingTestData, setCreatingTestData] = useState(false);
  
  // Goal setting states
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [currentGoal, setCurrentGoal] = useState<StudyGoal | null>(null);
  const [goalHistory, setGoalHistory] = useState<StudyGoal[]>([]);
  const [targetHours, setTargetHours] = useState(20);
  const [targetSessions, setTargetSessions] = useState(10);
  const [deadlineDays, setDeadlineDays] = useState(30);
  const [prediction, setPrediction] = useState<RegressionPrediction | null>(null);
  const [predictionHistory, setPredictionHistory] = useState<Array<{date: string, predicted: number, actual: number}>>([]);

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
  
  // Note: Regression model moved to ../utils/regressionModel.ts for better organization
  
  // Real-time listener for current goal
  useEffect(() => {
    if (!userId) return;
    
    console.log('[StudyProgressReport] Setting up real-time goal listener for userId:', userId);
    
    const unsubscribe = db.collection('studyGoals')
      .where('userId', '==', userId)
      .where('completed', '==', false)
      .onSnapshot((snapshot) => {
        console.log('[StudyProgressReport] Goal snapshot received, size:', snapshot.size);
        
        if (!snapshot.empty) {
          // Get the most recent goal by sorting client-side and exclude cancelled goals
          const goals = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as StudyGoal[];
          
          // Filter out cancelled goals
          const activeGoals = goals.filter(goal => !(goal as any).cancelled);
          
          console.log('[StudyProgressReport] Active goals after filtering:', activeGoals.length);
          
          if (activeGoals.length > 0) {
            // Sort by createdAt on client side
            activeGoals.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
            
            const latestGoal = activeGoals[0];
            setCurrentGoal(latestGoal);
            console.log('[StudyProgressReport] Active goal set:', latestGoal.id, 'Target:', latestGoal.targetHours, 'hours');
          } else {
            setCurrentGoal(null);
            console.log('[StudyProgressReport] No active goal found (all cancelled)');
          }
        } else {
          setCurrentGoal(null);
          console.log('[StudyProgressReport] No active goal found');
        }
      }, (error) => {
        console.error('[StudyProgressReport] Error listening to goals:', error);
        console.error('[StudyProgressReport] Error details:', error.message, error.code);
      });
    
    return () => {
      console.log('[StudyProgressReport] Unsubscribing from goal listener');
      unsubscribe();
    };
  }, [userId]);
  
  // Fetch goal history
  useEffect(() => {
    if (!userId) return;
    
    console.log('[StudyProgressReport] Setting up goal history listener');
    
    const unsubscribe = db.collection('studyGoals')
      .where('userId', '==', userId)
      .onSnapshot((snapshot) => {
        console.log('[StudyProgressReport] Goal history snapshot, size:', snapshot.size);
        
        // Filter to only show inactive goals (completed or cancelled)
        const allGoals = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as StudyGoal));
        
        const inactiveGoals = allGoals.filter(goal => {
          return goal.completed || (goal as any).cancelled;
        });
        
        // Sort by completion/cancellation date on client side and take last 5
        inactiveGoals.sort((a, b) => {
          const aTime = (a as any).completedAt?.toMillis() || 
                        (a as any).cancelledAt?.toMillis() || 
                        a.createdAt.toMillis();
          const bTime = (b as any).completedAt?.toMillis() || 
                        (b as any).cancelledAt?.toMillis() || 
                        b.createdAt.toMillis();
          return bTime - aTime;
        });
        
        const recentHistory = inactiveGoals.slice(0, 5);
        setGoalHistory(recentHistory);
        console.log('[StudyProgressReport] Goal history updated:', recentHistory.length, 'inactive goals');
      }, (error) => {
        console.error('[StudyProgressReport] Error listening to goal history:', error);
      });
    
    return () => {
      console.log('[StudyProgressReport] Unsubscribing from goal history listener');
      unsubscribe();
    };
  }, [userId]);
  
  // Calculate prediction and track history
  useEffect(() => {
    if (currentGoal && metrics && studySessions.length > 0) {
      // Filter sessions to only include those after goal was created
      const goalStartTime = currentGoal.createdAt.toMillis();
      const sessionsAfterGoalStart = studySessions.filter(session => 
        session.timestamp.toMillis() >= goalStartTime
      );
      
      // Calculate hours since goal started (relative to baseline)
      const startingHours = (currentGoal as any).startingHours || 0;
      const currentHoursSinceGoal = metrics.totalHours - startingHours;
      
      console.log('[StudyProgressReport] Goal prediction calculation:');
      console.log('  - Starting hours (baseline):', startingHours);
      console.log('  - Current total hours:', metrics.totalHours);
      console.log('  - Hours since goal started:', currentHoursSinceGoal);
      console.log('  - Sessions after goal start:', sessionsAfterGoalStart.length);
      
      const pred = predictStudyProgress(sessionsAfterGoalStart, currentGoal, currentHoursSinceGoal);
      setPrediction(pred);
      
      // Save prediction to history for tracking (use hours since goal start)
      const today = new Date().toLocaleDateString();
      setPredictionHistory(prev => {
        const filtered = prev.filter(p => p.date !== today);
        return [...filtered, {
          date: today,
          predicted: pred.predictedHours,
          actual: currentHoursSinceGoal
        }].slice(-7); // Keep last 7 days
      });
      
      // Save daily progress snapshot to Firestore
      if (currentGoal.id) {
        const updateData: any = {
          lastPrediction: {
            date: firebase.firestore.Timestamp.now(),
            predictedHours: pred.predictedHours,
            currentHours: currentHoursSinceGoal, // Hours since goal started
            currentSessions: metrics.totalSessions,
            confidence: pred.confidence,
            onTrack: pred.onTrack,
            dailyTarget: pred.dailyTarget
          }
        };
        
        // Add daily snapshot if not already added today
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        
        db.collection('studyGoals').doc(currentGoal.id).get().then(doc => {
          const data = doc.data();
          const snapshots = data?.progressSnapshots || [];
          const lastSnapshot = snapshots[snapshots.length - 1];
          const lastSnapshotDate = lastSnapshot?.date?.toDate();
          
          const hoursSinceGoalStart = currentHoursSinceGoal;
          
          // Only add snapshot if last one is from a different day
          if (!lastSnapshotDate || lastSnapshotDate < todayStart) {
            updateData.progressSnapshots = firebase.firestore.FieldValue.arrayUnion({
              date: firebase.firestore.Timestamp.now(),
              hours: hoursSinceGoalStart, // Hours relative to baseline
              sessions: metrics.totalSessions,
              predicted: pred.predictedHours,
              onTrack: pred.onTrack
            });
          }
          
          return db.collection('studyGoals').doc(currentGoal.id).update(updateData);
        }).catch(err => console.error('Error saving progress:', err));
      }
      
      // Check if goal is completed (using hours and sessions since goal started)
      const startingSessions = (currentGoal as any).startingSessions || 0;
      const sessionsSinceGoalStart = metrics.totalSessions - startingSessions;
      
      console.log('[StudyProgressReport] Goal progress check:');
      console.log('  - Hours progress:', currentHoursSinceGoal, '/', currentGoal.targetHours);
      console.log('  - Sessions progress:', sessionsSinceGoalStart, '/', currentGoal.targetSessions);
      
      if (currentHoursSinceGoal >= currentGoal.targetHours && sessionsSinceGoalStart >= currentGoal.targetSessions) {
        console.log('  - ✅ Goal completed! Marking as complete...');
        handleCompleteGoal();
      }
    }
  }, [currentGoal, metrics, studySessions]);
  
  // Create a new goal
  const handleCreateGoal = async () => {
    try {
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + deadlineDays);
      
      const baselineHours = metrics?.totalHours || 0;
      const baselineSessions = metrics?.totalSessions || 0;
      
      console.log('[StudyProgressReport] Creating new goal with baseline:');
      console.log('  - Target hours:', targetHours);
      console.log('  - Baseline hours:', baselineHours);
      console.log('  - This means you need', targetHours, 'NEW hours from this point');
      
      const newGoal: any = {
        userId,
        targetHours, // This is the TARGET of new hours to study
        targetSessions,
        deadline: firebase.firestore.Timestamp.fromDate(deadline),
        createdAt: firebase.firestore.Timestamp.now(),
        completed: false,
        startingHours: baselineHours, // Your current progress as baseline
        startingSessions: baselineSessions,
        progressSnapshots: [{
          date: firebase.firestore.Timestamp.now(),
          hours: 0, // Starting at 0 relative to baseline
          sessions: 0
        }]
      };
      
      const docRef = await db.collection('studyGoals').add(newGoal);
      console.log('[StudyProgressReport] Goal created:', docRef.id);
      setShowGoalModal(false);
      
      // Create notification
      await createNotification({
        receiverId: userId,
        type: 'system',
        title: 'New Study Goal Set! 🎯',
        message: `Target: ${targetHours} hours in ${deadlineDays} days. Let's do this!`
      });
    } catch (error) {
      console.error('Error creating goal:', error);
      alert('Failed to create goal. Please try again.');
    }
  };
  
  // Mark goal as completed
  const handleCompleteGoal = async () => {
    if (!currentGoal || !currentGoal.id || !metrics) return;
    
    try {
      const startingHours = (currentGoal as any).startingHours || 0;
      const startingSessions = (currentGoal as any).startingSessions || 0;
      const hoursSinceGoalStart = metrics.totalHours - startingHours;
      const sessionsSinceGoalStart = metrics.totalSessions - startingSessions;
      
      const completionData = {
        completed: true,
        completedAt: firebase.firestore.Timestamp.now(),
        finalHours: hoursSinceGoalStart, // Hours achieved relative to baseline
        finalSessions: sessionsSinceGoalStart, // Sessions relative to baseline
        daysToComplete: Math.ceil(
          (Date.now() - currentGoal.createdAt.toMillis()) / (1000 * 60 * 60 * 24)
        ),
        exceededBy: {
          hours: hoursSinceGoalStart - currentGoal.targetHours,
          sessions: sessionsSinceGoalStart - currentGoal.targetSessions
        }
      };
      
      await db.collection('studyGoals').doc(currentGoal.id).update(completionData);
      console.log('[StudyProgressReport] Goal completed:', completionData);
      
      // Create achievement notification
      await createNotification({
        receiverId: userId,
        type: 'achievement',
        title: '🎉 Goal Achieved!',
        message: `Congratulations! You reached your target of ${currentGoal.targetHours} study hours in ${completionData.daysToComplete} days!`
      });
      
      setPrediction(null);
      setPredictionHistory([]);
    } catch (error) {
      console.error('Error completing goal:', error);
    }
  };
  
  // Cancel/Delete current goal
  const handleCancelGoal = async () => {
    if (!currentGoal || !currentGoal.id) return;
    
    if (!confirm('Are you sure you want to cancel this goal? It will be moved to history.')) {
      return;
    }
    
    try {
      // Mark as cancelled instead of deleting
      const startingHours = (currentGoal as any).startingHours || 0;
      const startingSessions = (currentGoal as any).startingSessions || 0;
      const hoursSinceGoal = (metrics?.totalHours || 0) - startingHours;
      const sessionsSinceGoal = (metrics?.totalSessions || 0) - startingSessions;
      
      await db.collection('studyGoals').doc(currentGoal.id).update({
        cancelled: true,
        cancelledAt: firebase.firestore.Timestamp.now(),
        completed: false, // Not completed, but cancelled
        finalHours: hoursSinceGoal,
        finalSessions: sessionsSinceGoal,
        daysActive: Math.ceil(
          (Date.now() - currentGoal.createdAt.toMillis()) / (1000 * 60 * 60 * 24)
        )
      });
      
      console.log('[StudyProgressReport] Goal cancelled and moved to history');
      setPrediction(null);
      setPredictionHistory([]);
      
      await createNotification({
        receiverId: userId,
        type: 'system',
        title: 'Goal Cancelled',
        message: 'Your study goal has been cancelled. You can set a new one anytime!'
      });
    } catch (error) {
      console.error('Error cancelling goal:', error);
      alert('Failed to cancel goal. Please try again.');
    }
  };
  
  // Removed PDF generation function as we only need print functionality
  
  // Render prediction trend chart
  const renderPredictionChart = () => {
    if (!currentGoal || !prediction || predictionHistory.length === 0) return null;
    
    const data = {
      labels: predictionHistory.map(p => p.date),
      datasets: [
        {
          label: 'Actual Hours',
          data: predictionHistory.map(p => p.actual),
          borderColor: 'rgba(79, 70, 229, 1)',
          backgroundColor: 'rgba(79, 70, 229, 0.1)',
          borderWidth: 2,
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Predicted Hours',
          data: predictionHistory.map(p => p.predicted),
          borderColor: 'rgba(168, 85, 247, 1)',
          backgroundColor: 'rgba(168, 85, 247, 0.1)',
          borderWidth: 2,
          borderDash: [5, 5],
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Target',
          data: predictionHistory.map(() => currentGoal.targetHours),
          borderColor: 'rgba(34, 197, 94, 1)',
          backgroundColor: 'rgba(34, 197, 94, 0.1)',
          borderWidth: 2,
          borderDash: [10, 5],
          fill: false,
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
            text: 'Study Hours',
          },
        },
      },
      plugins: {
        legend: {
          display: true,
          position: 'top' as const,
        },
        tooltip: {
          callbacks: {
            label: function(context: any) {
              return `${context.dataset.label}: ${context.parsed.y.toFixed(1)} hours`;
            }
          }
        }
      },
    };
    
    return (
      <div className="h-64">
        <Line data={data} options={options} />
      </div>
    );
  };
  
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
      
      {/* Goal Setting Modal */}
      {showGoalModal && (
        <div className="fixed inset-0 backdrop-blur-sm bg-white/30 flex items-center justify-center z-50 print-hide">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-2xl font-bold mb-4">Set Study Goal 🎯</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Target Study Hours
                </label>
                <input
                  type="number"
                  value={targetHours}
                  onChange={(e) => setTargetHours(parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  min="1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Target Sessions
                </label>
                <input
                  type="number"
                  value={targetSessions}
                  onChange={(e) => setTargetSessions(parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  min="1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Deadline (Days from now)
                </label>
                <input
                  type="number"
                  value={deadlineDays}
                  onChange={(e) => setDeadlineDays(parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  min="1"
                />
              </div>
            </div>
            <div className="mt-6 flex space-x-3">
              <button
                onClick={handleCreateGoal}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
              >
                Create Goal
              </button>
              <button
                onClick={() => setShowGoalModal(false)}
                className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      
      <div className="flex justify-between items-center mb-6 print-hide">
        <div>
          <h1 className="text-2xl font-bold">Study Progress Report</h1>
          <p className="text-slate-500">Analyze your study habits and progress</p>
        </div>
        <div className="flex space-x-2">
          {!currentGoal && (
            <>
              <button
                onClick={() => setShowGoalModal(true)}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                Set Goal
              </button>
              <button
                onClick={async () => {
                  console.log('[Debug] Checking goals in Firestore for userId:', userId);
                  const snapshot = await db.collection('studyGoals').where('userId', '==', userId).get();
                  console.log('[Debug] Total goals found:', snapshot.size);
                  snapshot.docs.forEach(doc => {
                    console.log('[Debug] Goal:', doc.id, doc.data());
                  });
                }}
                className="px-3 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-sm"
                title="Debug: Check goals"
              >
                🔍
              </button>
            </>
          )}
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
          {/* Goal Progress with AI Prediction */}
          {currentGoal && prediction && (
            <Card>
              <div className="p-6 card-print bg-gradient-to-r from-indigo-50 to-purple-50">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 flex items-center">
                      🎯 Current Study Goal
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Deadline: {currentGoal.deadline.toDate().toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      prediction.onTrack ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                    }`}>
                      {prediction.onTrack ? '✓ On Track' : '⚠ Needs Effort'}
                    </span>
                    <button
                      onClick={handleCancelGoal}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors print-hide"
                      title="Cancel Goal"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                      </svg>
                    </button>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Progress Bars */}
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium">Hours Progress</span>
                        <span>
                          {(() => {
                            // Calculate hours from sessions AFTER goal creation
                            const goalStartTime = currentGoal.createdAt.toMillis();
                            const sessionsAfterGoal = studySessions.filter(session =>
                              session.timestamp && session.timestamp.toMillis() >= goalStartTime
                            );
                            const totalMinutes = sessionsAfterGoal.reduce((sum, session) => sum + session.duration, 0);
                            const hoursSinceGoal = totalMinutes / 60;
                            return `${hoursSinceGoal.toFixed(1)} / ${currentGoal.targetHours}`;
                          })()}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div 
                          className="bg-indigo-600 h-3 rounded-full transition-all duration-500"
                          style={{ 
                            width: `${(() => {
                              const goalStartTime = currentGoal.createdAt.toMillis();
                              const sessionsAfterGoal = studySessions.filter(session =>
                                session.timestamp && session.timestamp.toMillis() >= goalStartTime
                              );
                              const totalMinutes = sessionsAfterGoal.reduce((sum, session) => sum + session.duration, 0);
                              const hoursSinceGoal = totalMinutes / 60;
                              return Math.min(100, (hoursSinceGoal / currentGoal.targetHours) * 100);
                            })()}%` 
                          }}
                        ></div>
                      </div>
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium">Sessions Progress</span>
                        <span>
                          {(() => {
                            // Calculate sessions AFTER goal creation
                            const goalStartTime = currentGoal.createdAt.toMillis();
                            const sessionsAfterGoal = studySessions.filter(session =>
                              session.timestamp && session.timestamp.toMillis() >= goalStartTime
                            );
                            return `${sessionsAfterGoal.length} / ${currentGoal.targetSessions}`;
                          })()}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3">
                        <div 
                          className="bg-purple-600 h-3 rounded-full transition-all duration-500"
                          style={{ 
                            width: `${(() => {
                              const goalStartTime = currentGoal.createdAt.toMillis();
                              const sessionsAfterGoal = studySessions.filter(session =>
                                session.timestamp && session.timestamp.toMillis() >= goalStartTime
                              );
                              return Math.min(100, (sessionsAfterGoal.length / currentGoal.targetSessions) * 100);
                            })()}%` 
                          }}
                        ></div>
                      </div>
                    </div>
                  </div>
                  
                  {/* AI Prediction */}
                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
                      </svg>
                      AI Prediction
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Predicted Hours:</span>
                        <span className="font-semibold">{prediction.predictedHours.toFixed(1)} hrs</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Days Remaining:</span>
                        <span className="font-semibold">{prediction.daysRemaining} days</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Hours Needed:</span>
                        <span className="font-semibold">{prediction.hoursNeeded.toFixed(1)} hrs</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Daily Target:</span>
                        <span className="font-semibold text-indigo-600">{prediction.dailyTarget.toFixed(1)} hrs/day</span>
                      </div>
                      <div className="mt-3 pt-3 border-t">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Confidence:</span>
                          <div className="flex items-center">
                            <div className="w-24 bg-gray-200 rounded-full h-2 mr-2">
                              <div 
                                className="bg-green-500 h-2 rounded-full"
                                style={{ width: `${prediction.confidence * 100}%` }}
                              ></div>
                            </div>
                            <span className="text-xs font-semibold">{(prediction.confidence * 100).toFixed(0)}%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {prediction.hoursNeeded > 0 && (
                  <div className={`mt-4 p-3 rounded-lg ${
                    prediction.onTrack ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                  }`}>
                    <p className="text-sm font-medium">
                      {prediction.onTrack 
                        ? `🌟 Great job! Keep studying ${prediction.dailyTarget.toFixed(1)} hours daily to stay on track.`
                        : `⚡ You need to study ${prediction.dailyTarget.toFixed(1)} hours daily to reach your goal. Let's push harder!`
                      }
                    </p>
                  </div>
                )}
                
                {/* Prediction Trend Chart */}
                {predictionHistory.length > 1 && (
                  <div className="mt-6">
                    <h3 className="font-bold text-lg mb-3">Progress Trend (Last 7 Days)</h3>
                    {renderPredictionChart()}
                  </div>
                )}
              </div>
            </Card>
          )}
          
          {/* Goal History */}
          {goalHistory.length > 0 && (
            <Card>
              <div className="p-6 card-print">
                <h3 className="text-lg font-bold mb-4 flex items-center">
                  <svg className="w-5 h-5 mr-2 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                  </svg>
                  Goal History
                </h3>
                <div className="space-y-3">
                  {goalHistory.map((goal, index) => {
                    const isCancelled = (goal as any).cancelled;
                    const isCompleted = goal.completed && !isCancelled;
                    const dateLabel = isCancelled ? 'Cancelled' : 'Completed';
                    const dateValue = isCancelled 
                      ? (goal as any).cancelledAt?.toDate().toLocaleDateString() 
                      : (goal as any).completedAt?.toDate().toLocaleDateString();
                    const daysCount = isCancelled 
                      ? (goal as any).daysActive 
                      : (goal as any).daysToComplete;
                    
                    return (
                      <div key={goal.id || index} className={`border rounded-lg p-4 ${
                        isCompleted ? 'bg-green-50' : 'bg-gray-50'
                      }`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-semibold text-gray-900">
                              {(goal as any).finalHours?.toFixed(1) || 0} hours achieved
                            </p>
                            <p className="text-sm text-gray-600">
                              Target: {goal.targetHours} hours in {daysCount || 0} days
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              {dateLabel}: {dateValue || 'N/A'}
                            </p>
                          </div>
                          <div className="flex flex-col items-end">
                            {isCompleted ? (
                              <>
                                <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-semibold rounded">
                                  ✓ Completed
                                </span>
                                {(goal as any).exceededBy?.hours > 0 && (
                                  <span className="text-xs text-indigo-600 mt-1">
                                    +{(goal as any).exceededBy.hours.toFixed(1)} hrs extra!
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="px-2 py-1 bg-gray-200 text-gray-700 text-xs font-semibold rounded">
                                ✕ Cancelled
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}
          
          {/* User Points & Level */}
          <UserPoints userId={userId} />
          
          {/* Study Activity Heat Map */}
          <HeatMapCalendar userId={userId} />
          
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

          {/* Quick Actions */}
          {onNavigate && (
            <QuickActions onNavigate={onNavigate} />
          )}
        </div>
      )}
    </div>
  );
};

export default StudyProgressReport;