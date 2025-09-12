import firebase from 'firebase/compat/app';
import { db } from '../firebaseConfig';

// Create a set of study sessions for testing purposes
export const createTestStudySessions = async (userId: string) => {
  try {
    // Sample data for today and the past few days
    const sessions = [
      {
        userId,
        subject: 'Mathematics',
        duration: 60, // 60 minutes
        notes: 'Algebra practice',
        timestamp: firebase.firestore.Timestamp.fromDate(new Date())
      },
      {
        userId,
        subject: 'Physics',
        duration: 45, // 45 minutes
        notes: 'Mechanics review',
        timestamp: firebase.firestore.Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000)) // yesterday
      },
      {
        userId,
        subject: 'Computer Science',
        duration: 90, // 90 minutes
        notes: 'Algorithm practice',
        timestamp: firebase.firestore.Timestamp.fromDate(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)) // 2 days ago
      },
      {
        userId,
        subject: 'Mathematics',
        duration: 30, // 30 minutes
        notes: 'Calculus',
        timestamp: firebase.firestore.Timestamp.fromDate(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)) // 3 days ago
      },
      {
        userId,
        subject: 'History',
        duration: 75, // 75 minutes
        notes: 'World War II',
        timestamp: firebase.firestore.Timestamp.fromDate(new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)) // 4 days ago
      }
    ];
    
    // Add sessions individually instead of using a batch
    // This can help avoid Firestore index issues
    for (const session of sessions) {
      await db.collection('studySessions').add(session);
    }
    
    console.log(`Created ${sessions.length} test study sessions for user ${userId}`);
    return true;
  } catch (error) {
    console.error('Error creating test study sessions:', error);
    return false;
  }
};