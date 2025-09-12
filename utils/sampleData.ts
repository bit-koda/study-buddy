import firebase from 'firebase/compat/app';
import { db } from '../firebaseConfig';

// Function to create sample study sessions for a user
export const createSampleStudySessions = async (userId: string) => {
  try {
    // Check if user already has study sessions
    const existingSessionsSnapshot = await db.collection('studySessions')
      .where('userId', '==', userId)
      .limit(1)
      .get();
    
    if (!existingSessionsSnapshot.empty) {
      console.log('User already has study sessions');
      return;
    }
    
    // Sample subjects
    const subjects = ['Mathematics', 'Physics', 'Computer Science', 'History', 'Literature'];
    
    // Create sessions over the past 30 days
    const now = new Date();
    const sessions = [];
    
    for (let i = 0; i < 30; i++) {
      // Skip some days randomly to create gaps
      if (Math.random() > 0.7) continue;
      
      const date = new Date();
      date.setDate(now.getDate() - i);
      
      // Random number of sessions per day (1-3)
      const sessionsPerDay = Math.floor(Math.random() * 3) + 1;
      
      for (let j = 0; j < sessionsPerDay; j++) {
        const subject = subjects[Math.floor(Math.random() * subjects.length)];
        const duration = Math.floor(Math.random() * 90) + 30; // 30-120 minutes
        
        // Adjust time within the day
        date.setHours(Math.floor(Math.random() * 12) + 8); // Between 8 AM and 8 PM
        date.setMinutes(Math.floor(Math.random() * 60));
        
        sessions.push({
          userId,
          subject,
          duration,
          notes: `Study session for ${subject}`,
          timestamp: firebase.firestore.Timestamp.fromDate(date)
        });
      }
    }
    
    // Add sessions to Firestore in batches
    const batchSize = 20;
    for (let i = 0; i < sessions.length; i += batchSize) {
      const batch = db.batch();
      const chunk = sessions.slice(i, i + batchSize);
      
      chunk.forEach(session => {
        const docRef = db.collection('studySessions').doc();
        batch.set(docRef, session);
      });
      
      await batch.commit();
    }
    
    console.log(`Created ${sessions.length} sample study sessions for user ${userId}`);
  } catch (error) {
    console.error('Error creating sample data:', error);
  }
};