import type { UserPreferences, UserProfile } from '../types';
import { StudyTime, StudyStyle } from '../types';

const timeSimilarity = (userTime: StudyTime, buddyTime: StudyTime): number => {
  if (userTime === buddyTime) return 1.0;
  if (
    (userTime === StudyTime.Morning && buddyTime === StudyTime.Afternoon) ||
    (userTime === StudyTime.Afternoon && buddyTime === StudyTime.Morning) ||
    (userTime === StudyTime.Afternoon && buddyTime === StudyTime.Evening) ||
    (userTime === StudyTime.Evening && buddyTime === StudyTime.Afternoon)
  ) {
    return 0.5;
  }
  return 0;
};

const styleSimilarity = (userStyle: StudyStyle, buddyStyle: StudyStyle): number => {
  if (userStyle === buddyStyle) return 1.0;
  if (userStyle === StudyStyle.Mixed || buddyStyle === StudyStyle.Mixed) return 0.7;
  if (
    (userStyle === StudyStyle.Collaborative && buddyStyle === StudyStyle.Independent) ||
    (userStyle === StudyStyle.Independent && buddyStyle === StudyStyle.Collaborative)
  ) {
    return 0.1;
  }
  return 0;
};

const subjectSimilarity = (userSubject: string, buddySubject: string): number => {
  return userSubject === buddySubject ? 1.0 : 0.4;
};

export const calculateCompatibility = (user: UserPreferences, buddy: UserProfile): number => {
  const weights = {
    time: 0.4,
    style: 0.35,
    subject: 0.25,
  };

  const timeScore = timeSimilarity(user.studyTime, buddy.studyTime);
  const styleScore = styleSimilarity(user.studyStyle, buddy.studyStyle);
  const subjectScore = subjectSimilarity(user.subjectStrength, buddy.subjectStrength);

  const totalScore =
    timeScore * weights.time +
    styleScore * weights.style +
    subjectScore * weights.subject;

  return Math.round(totalScore * 100);
};