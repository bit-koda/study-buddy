/**
 * LINEAR REGRESSION MODEL FOR STUDY PROGRESS PREDICTION
 * ========================================================
 * 
 * This module implements a Simple Linear Regression algorithm to predict
 * whether a student will achieve their study goals based on historical
 * study session data.
 * 
 * MATHEMATICAL FOUNDATION:
 * The model uses the least squares method to fit a line through data points:
 * 
 *   y = mx + b
 * 
 * Where:
 *   - y = cumulative study hours (dependent variable)
 *   - x = days since start (independent variable)
 *   - m = slope (daily study rate)
 *   - b = y-intercept (starting point)
 * 
 * ALGORITHM STEPS:
 * 1. Data Collection: Group study sessions by day
 * 2. Time Series Creation: Calculate cumulative hours over time
 * 3. Regression Coefficients: Calculate slope (m) and intercept (b)
 * 4. Prediction: Forecast hours at future deadline date
 * 5. Confidence Metric: Calculate R² (coefficient of determination)
 * 
 * @author Study Tracker Team
 * @version 2.0
 * @date October 11, 2025
 */

import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

/**
 * Interface for study session data
 */
export interface StudySession {
  id: string;
  userId: string;
  duration: number; // in minutes
  subject: string;
  notes: string;
  timestamp: firebase.firestore.Timestamp;
}

/**
 * Interface for study goal data
 */
export interface StudyGoal {
  id?: string;
  userId: string;
  targetHours: number;
  targetSessions: number;
  deadline: firebase.firestore.Timestamp;
  createdAt: firebase.firestore.Timestamp;
  completed: boolean;
}

/**
 * Interface for regression prediction results
 */
export interface RegressionPrediction {
  predictedHours: number;    // Predicted total hours at deadline
  daysRemaining: number;      // Days left until deadline
  hoursNeeded: number;        // Additional hours needed to reach goal
  dailyTarget: number;        // Hours per day needed to stay on track
  onTrack: boolean;           // Whether user is on track to meet goal
  confidence: number;         // R² value (0-1) indicating prediction accuracy
  
  // Additional metrics for analysis
  slope?: number;             // Daily study rate (m)
  intercept?: number;         // Starting point (b)
  dataPoints?: number;        // Number of data points used
  rSquared?: number;          // Detailed R² calculation
}

/**
 * Interface for daily study data point
 */
interface DailyDataPoint {
  day: number;               // Days since start
  cumulativeHours: number;   // Total hours studied up to this day
}

/**
 * LINEAR REGRESSION PREDICTION MODEL
 * ===================================
 * 
 * Predicts study progress using Simple Linear Regression
 * 
 * FORMULAS USED:
 * 
 * 1. SLOPE (m):
 *    m = (n*ΣXY - ΣX*ΣY) / (n*ΣXX - (ΣX)²)
 * 
 * 2. INTERCEPT (b):
 *    b = (ΣY - m*ΣX) / n
 * 
 * 3. PREDICTION:
 *    predictedHours = m * daysUntilDeadline + b
 * 
 * 4. R² (Coefficient of Determination):
 *    R² = 1 - (SSresidual / SStotal)
 *    
 *    Where:
 *    - SSresidual = Σ(actual - predicted)²
 *    - SStotal = Σ(actual - mean)²
 * 
 * R² INTERPRETATION:
 *    - 1.0 = Perfect prediction
 *    - 0.8-0.9 = Strong prediction
 *    - 0.6-0.7 = Moderate prediction
 *    - 0.0-0.5 = Weak prediction
 * 
 * @param sessions Array of historical study sessions
 * @param goal User's study goal with target and deadline
 * @param currentHours Current total study hours (for fallback)
 * @returns RegressionPrediction with forecast and confidence metrics
 */
export function predictStudyProgress(
  sessions: StudySession[],
  goal: StudyGoal,
  currentHours: number
): RegressionPrediction {
  
  console.log('═══════════════════════════════════════════════════');
  console.log('🤖 LINEAR REGRESSION MODEL EXECUTION');
  console.log('═══════════════════════════════════════════════════');
  console.log('📊 Input Data:');
  console.log('   - Study Sessions:', sessions.length);
  console.log('   - Target Hours:', goal.targetHours);
  console.log('   - Current Hours:', currentHours);
  console.log('   - Deadline:', goal.deadline.toDate().toLocaleDateString());
  
  // STEP 1: DATA PREPARATION
  // Group sessions by day and calculate cumulative hours
  const dailyData = prepareDailyData(sessions);
  
  console.log('\n📈 Step 1: Data Preparation Complete');
  console.log('   - Data Points:', dailyData.length);
  
  // STEP 2: HANDLE INSUFFICIENT DATA
  // Need at least 2 data points for regression
  if (dailyData.length < 2) {
    console.log('\n⚠️  Insufficient data for regression (need ≥2 points)');
    console.log('   Using simple linear projection...');
    return handleInsufficientData(goal, currentHours);
  }
  
  // STEP 3: CALCULATE REGRESSION COEFFICIENTS
  const { slope, intercept, rSquared } = calculateRegressionCoefficients(dailyData);
  
  console.log('\n🧮 Step 2: Regression Coefficients Calculated');
  console.log('   - Slope (m):', slope.toFixed(4), 'hours/day');
  console.log('   - Intercept (b):', intercept.toFixed(4), 'hours');
  console.log('   - R² (confidence):', (rSquared * 100).toFixed(2) + '%');
  
  // STEP 4: CALCULATE TIME METRICS
  const today = new Date();
  const daysRemaining = Math.ceil(
    (goal.deadline.toDate().getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  const firstDate = new Date(
    Math.min(...sessions.map(s => s.timestamp.toDate().getTime()))
  );
  const daysSinceStart = Math.floor(
    (today.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  const daysUntilDeadline = daysSinceStart + daysRemaining;
  
  console.log('\n⏱️  Step 3: Time Metrics');
  console.log('   - Days since start:', daysSinceStart);
  console.log('   - Days remaining:', daysRemaining);
  console.log('   - Total days to deadline:', daysUntilDeadline);
  
  // STEP 5: MAKE PREDICTION
  // Using the formula: y = mx + b
  const predictedHours = slope * daysUntilDeadline + intercept;
  
  console.log('\n🎯 Step 4: Prediction Generated');
  console.log('   - Formula: y = mx + b');
  console.log('   - Calculation:', slope.toFixed(4), '×', daysUntilDeadline, '+', intercept.toFixed(4));
  console.log('   - Predicted Hours:', predictedHours.toFixed(2));
  
  // STEP 6: CALCULATE TARGETS
  const hoursNeeded = Math.max(0, goal.targetHours - currentHours);
  const dailyTarget = daysRemaining > 0 
    ? hoursNeeded / daysRemaining 
    : hoursNeeded;
  const onTrack = predictedHours >= goal.targetHours;
  
  console.log('\n📊 Step 5: Target Analysis');
  console.log('   - Hours needed:', hoursNeeded.toFixed(2));
  console.log('   - Daily target:', dailyTarget.toFixed(2), 'hrs/day');
  console.log('   - Status:', onTrack ? '✅ ON TRACK' : '⚠️  NEEDS MORE EFFORT');
  
  console.log('\n═══════════════════════════════════════════════════');
  console.log('✨ PREDICTION COMPLETE');
  console.log('═══════════════════════════════════════════════════\n');
  
  return {
    predictedHours: Math.max(0, predictedHours),
    daysRemaining,
    hoursNeeded,
    dailyTarget,
    onTrack,
    confidence: Math.max(0, Math.min(1, rSquared)),
    slope,
    intercept,
    dataPoints: dailyData.length,
    rSquared
  };
}

/**
 * STEP 1: DATA PREPARATION
 * =========================
 * 
 * Converts raw study sessions into time-series data suitable for regression.
 * Groups sessions by day and calculates cumulative study hours.
 * 
 * @param sessions Array of study sessions
 * @returns Array of daily data points with cumulative hours
 */
function prepareDailyData(sessions: StudySession[]): DailyDataPoint[] {
  // Map to store hours per day
  const sessionsByDate = new Map<string, number>();
  
  // Group sessions by date and sum hours
  sessions.forEach(session => {
    const date = session.timestamp.toDate().toDateString();
    const hours = session.duration / 60; // Convert minutes to hours
    sessionsByDate.set(date, (sessionsByDate.get(date) || 0) + hours);
  });
  
  // Sort dates chronologically
  const sortedDates = Array.from(sessionsByDate.keys()).sort((a, b) =>
    new Date(a).getTime() - new Date(b).getTime()
  );
  
  if (sortedDates.length === 0) return [];
  
  // Calculate days since first session and cumulative hours
  const firstDate = new Date(sortedDates[0]);
  const dailyData: DailyDataPoint[] = [];
  let cumulativeHours = 0;
  
  sortedDates.forEach(dateStr => {
    const currentDate = new Date(dateStr);
    const daysSinceStart = Math.floor(
      (currentDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    
    cumulativeHours += sessionsByDate.get(dateStr) || 0;
    
    dailyData.push({
      day: daysSinceStart,
      cumulativeHours
    });
  });
  
  return dailyData;
}

/**
 * STEP 2: REGRESSION COEFFICIENT CALCULATION
 * ===========================================
 * 
 * Implements the Least Squares Method to find the best-fit line.
 * 
 * MATHEMATICAL DERIVATION:
 * 
 * Given n data points (x₁, y₁), (x₂, y₂), ..., (xₙ, yₙ)
 * We want to minimize: Σ(yᵢ - (mxᵢ + b))²
 * 
 * Taking partial derivatives and setting to zero:
 * ∂/∂m = 0  and  ∂/∂b = 0
 * 
 * This gives us the normal equations:
 * 
 * SLOPE:
 *   m = (n*ΣXY - ΣX*ΣY) / (n*ΣXX - (ΣX)²)
 * 
 * INTERCEPT:
 *   b = (ΣY - m*ΣX) / n
 * 
 * R² CALCULATION:
 *   SSresidual = Σ(yᵢ - ŷᵢ)²  (sum of squared residuals)
 *   SStotal = Σ(yᵢ - ȳ)²      (total sum of squares)
 *   R² = 1 - (SSresidual / SStotal)
 * 
 * @param dailyData Array of daily data points
 * @returns Slope, intercept, and R² values
 */
function calculateRegressionCoefficients(dailyData: DailyDataPoint[]): {
  slope: number;
  intercept: number;
  rSquared: number;
} {
  const n = dailyData.length;
  
  // Calculate sums for regression formulas
  let sumX = 0;      // Σx
  let sumY = 0;      // Σy
  let sumXY = 0;     // Σ(x*y)
  let sumXX = 0;     // Σ(x²)
  
  dailyData.forEach(point => {
    sumX += point.day;
    sumY += point.cumulativeHours;
    sumXY += point.day * point.cumulativeHours;
    sumXX += point.day * point.day;
  });
  
  // CALCULATE SLOPE (m)
  // Formula: m = (n*ΣXY - ΣX*ΣY) / (n*ΣXX - (ΣX)²)
  const numerator = n * sumXY - sumX * sumY;
  const denominator = n * sumXX - sumX * sumX;
  const slope = denominator !== 0 ? numerator / denominator : 0;
  
  // CALCULATE INTERCEPT (b)
  // Formula: b = (ΣY - m*ΣX) / n
  const intercept = (sumY - slope * sumX) / n;
  
  // CALCULATE R² (Coefficient of Determination)
  const yMean = sumY / n;
  
  let ssTotal = 0;      // Total sum of squares
  let ssResidual = 0;   // Residual sum of squares
  
  dailyData.forEach(point => {
    const predicted = slope * point.day + intercept;
    ssTotal += Math.pow(point.cumulativeHours - yMean, 2);
    ssResidual += Math.pow(point.cumulativeHours - predicted, 2);
  });
  
  const rSquared = ssTotal !== 0 ? 1 - (ssResidual / ssTotal) : 0;
  
  return { slope, intercept, rSquared };
}

/**
 * FALLBACK FOR INSUFFICIENT DATA
 * ===============================
 * 
 * When there are fewer than 2 data points, regression cannot be performed.
 * This function provides a simple linear projection based on current progress.
 * 
 * @param goal Study goal
 * @param currentHours Current total hours
 * @returns Basic prediction without regression
 */
function handleInsufficientData(
  goal: StudyGoal,
  currentHours: number
): RegressionPrediction {
  const daysRemaining = Math.ceil(
    (goal.deadline.toDate().getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  const hoursNeeded = Math.max(0, goal.targetHours - currentHours);
  const dailyTarget = daysRemaining > 0 ? hoursNeeded / daysRemaining : hoursNeeded;
  
  console.log('   - Days remaining:', daysRemaining);
  console.log('   - Hours needed:', hoursNeeded.toFixed(2));
  console.log('   - Daily target:', dailyTarget.toFixed(2), 'hrs/day');
  console.log('   - Confidence: Low (insufficient data)');
  
  return {
    predictedHours: currentHours,
    daysRemaining,
    hoursNeeded,
    dailyTarget,
    onTrack: false,
    confidence: 0.1, // Low confidence due to insufficient data
    slope: 0,
    intercept: currentHours,
    dataPoints: 0,
    rSquared: 0
  };
}

/**
 * UTILITY: FORMAT PREDICTION FOR DISPLAY
 * =======================================
 * 
 * Formats regression prediction results into human-readable format
 * 
 * @param prediction Regression prediction object
 * @returns Formatted string for display
 */
export function formatPrediction(prediction: RegressionPrediction): string {
  const lines = [
    '═══════════════════════════════════════',
    '📊 STUDY PROGRESS PREDICTION',
    '═══════════════════════════════════════',
    '',
    `🎯 Predicted Hours: ${prediction.predictedHours.toFixed(1)} hours`,
    `⏰ Days Remaining: ${prediction.daysRemaining} days`,
    `📚 Hours Needed: ${prediction.hoursNeeded.toFixed(1)} hours`,
    `📈 Daily Target: ${prediction.dailyTarget.toFixed(1)} hours/day`,
    `✨ Confidence: ${(prediction.confidence * 100).toFixed(0)}%`,
    `📊 Status: ${prediction.onTrack ? '✅ ON TRACK' : '⚠️  NEEDS EFFORT'}`,
    '',
    '--- Technical Details ---',
    `Data Points: ${prediction.dataPoints}`,
    `Slope (m): ${prediction.slope?.toFixed(4)} hrs/day`,
    `Intercept (b): ${prediction.intercept?.toFixed(4)} hrs`,
    `R² Score: ${prediction.rSquared?.toFixed(4)}`,
    '',
    '═══════════════════════════════════════'
  ];
  
  return lines.join('\n');
}

/**
 * EXPORT FOR TESTING
 * ===================
 * 
 * These functions are exported for unit testing purposes
 */
export const __testing = {
  prepareDailyData,
  calculateRegressionCoefficients,
  handleInsufficientData
};
