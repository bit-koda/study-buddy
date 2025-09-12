// We don't need to import GoogleGenAI as we'll use the mock insights directly
// to avoid API key requirements and simplify the implementation

// Create a service that generates study insights based on data
export const generateStudyInsights = async (studyData: any): Promise<string> => {
  // Always use mock insights to ensure the component works without API key
  return generateMockInsights(studyData);
};

// Fallback function to generate mock insights if the API call fails
const generateMockInsights = (data: any): string => {
  const insights = [];
  
  // Time-based insights
  if (data.totalHours < 5) {
    insights.push("Your study time is relatively low. Consider setting aside specific times each day for studying to build a consistent habit.");
  } else if (data.totalHours > 20) {
    insights.push("You're dedicating significant time to studying! Make sure to balance with breaks to prevent burnout.");
  }
  
  // Session length insights
  if (data.averageSessionLength < 30) {
    insights.push("Your study sessions are quite short. While short sessions can be effective for certain subjects, consider extending some sessions for deeper focus.");
  } else if (data.averageSessionLength > 90) {
    insights.push("Your study sessions are longer than average. Consider implementing the Pomodoro technique (25 minutes of study, 5-minute break) to maintain focus and effectiveness.");
  }
  
  // Subject distribution
  if (data.topSubjects.length === 1) {
    insights.push(`You're focusing primarily on ${data.topSubjects[0]?.subject || 'one subject'}. Consider broadening your study to include related topics for a more holistic understanding.`);
  } else if (data.topSubjects.length > 3) {
    insights.push("You're studying a diverse range of subjects. Consider identifying connections between these subjects to reinforce your learning.");
  }
  
  // Weekly pattern
  const weekdayHours = data.weeklyDistribution.slice(1, 6).reduce((sum: number, day: any) => sum + day.hours, 0);
  const weekendHours = (data.weeklyDistribution[0]?.hours || 0) + (data.weeklyDistribution[6]?.hours || 0);
  
  if (weekdayHours > weekendHours * 3) {
    insights.push("You study significantly more on weekdays. Consider adding some weekend study sessions to maintain momentum.");
  } else if (weekendHours > weekdayHours * 2) {
    insights.push("You concentrate your studying on weekends. Try to distribute your study time more evenly throughout the week for better retention.");
  }
  
  // Consistency insights
  if (data.streak > 5) {
    insights.push(`Excellent work maintaining a ${data.streak}-day study streak! Consistency is key to effective learning.`);
  } else if (data.streak < 2) {
    insights.push("Try to study more consistently. Even short daily sessions can significantly improve retention compared to occasional longer sessions.");
  }
  
  // Study optimization
  const mostProductiveDay = [...data.weeklyDistribution].sort((a: any, b: any) => b.hours - a.hours)[0];
  if (mostProductiveDay) {
    insights.push(`Your most productive study day appears to be ${mostProductiveDay.day}. Consider scheduling challenging topics on this day.`);
  }
  
  // Learning methodology
  insights.push("Consider implementing active recall and spaced repetition techniques for more effective learning. Testing yourself on material is more effective than passive review.");
  
  // Personalized recommendation
  if (data.topSubjects.length > 0) {
    insights.push(`For your primary subject (${data.topSubjects[0]?.subject || 'your main focus'}), consider setting specific learning goals and tracking your progress toward mastering key concepts.`);
  }
  
  return insights.join("\n\n");
};