import type { User } from 'firebase/auth';
import type { Timestamp } from 'firebase/firestore';

export type { User as FirebaseUser };

export enum StudyTime {
  Morning = 'Morning',
  Afternoon = 'Afternoon',
  Evening = 'Evening',
}

export enum StudyStyle {
  Collaborative = 'Collaborative',
  Independent = 'Independent',
  Mixed = 'Mixed',
}

export enum SubjectStrength {
  STEM = 'STEM',
  Humanities = 'Humanities',
  Arts = 'Arts',
  Languages = 'Languages',
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string | null;
  avatar: string;
  bio: string;
  studyTime: StudyTime;
  studyStyle: StudyStyle;
  subjectStrength: SubjectStrength;
}

// UserPreferences can be a subset or the same as UserProfile for compatibility calculation
export type UserPreferences = Pick<UserProfile, 'studyTime' | 'studyStyle' | 'subjectStrength'>;


export interface ChatMessage {
  id?: string;
  role: 'user' | 'model';
  text: string;
  timestamp?: Timestamp;
}

export interface Group {
    id: string;
    name: string;
    subject: string;
    description: string;
    members: string[]; // array of user UIDs
    createdBy: string; // user UID
    createdAt: Timestamp;
}

export interface GroupChatMessage {
  id?: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  timestamp: Timestamp;
}