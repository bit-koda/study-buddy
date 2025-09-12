import { calculateCompatibility } from './fuzzyLogic';
import { UserProfile, UserPreferences } from '../types';

/**
 * Enhanced compatibility calculation that takes into account user preferences and additional factors
 * @param currentUser - The current user's preferences and profile
 * @param potentialPartners - List of potential study partners
 * @returns - Sorted array of partners with compatibility scores
 */
export const findCompatiblePartners = (
  currentUser: UserProfile,
  potentialPartners: UserProfile[]
): { user: UserProfile; score: number }[] => {
  // Extract current user preferences for comparison
  const currentPreferences: UserPreferences = {
    studyTime: currentUser.studyTime,
    studyStyle: currentUser.studyStyle,
    subjectStrength: currentUser.subjectStrength
  };

  // Calculate compatibility scores for each potential partner
  const partnersWithScores = potentialPartners
    .filter(partner => partner.uid !== currentUser.uid) // Exclude current user
    .map(partner => {
      // Basic compatibility from fuzzy logic
      const baseScore = calculateCompatibility(currentPreferences, partner);
      
      // Additional scoring factors can be applied here
      let finalScore = baseScore;
      
      // Bonus for active users (those with study sessions)
      if (partner.studySessions && partner.studySessions > 0) {
        finalScore += Math.min(partner.studySessions / 10, 5); // Up to 5 bonus points for activity
      }
      
      // Bonus for users with higher streak (consistency)
      if (partner.streak && partner.streak > 2) {
        finalScore += Math.min(partner.streak, 3); // Up to 3 bonus points for streak
      }
      
      return {
        user: partner,
        score: Math.min(finalScore, 100) // Cap at 100%
      };
    });

  // Sort by compatibility score (highest first)
  return partnersWithScores.sort((a, b) => b.score - a.score);
};

/**
 * Filter compatible partners based on specific criteria
 * @param compatiblePartners - Array of partners with compatibility scores
 * @param filters - Object containing filter criteria
 * @returns - Filtered array of partners
 */
export const filterPartners = (
  compatiblePartners: { user: UserProfile; score: number }[],
  filters: {
    minScore?: number;
    subject?: string;
    studyTime?: string;
    studyStyle?: string;
  }
): { user: UserProfile; score: number }[] => {
  return compatiblePartners.filter(({ user, score }) => {
    // Apply minimum compatibility score filter
    if (filters.minScore && score < filters.minScore) return false;
    
    // Apply subject filter if specified
    if (filters.subject && filters.subject !== 'all' && 
        user.subjectStrength !== filters.subject) {
      return false;
    }
    
    // Apply study time filter if specified
    if (filters.studyTime && filters.studyTime !== 'all' && user.studyTime !== filters.studyTime) {
      return false;
    }
    
    // Apply study style filter if specified
    if (filters.studyStyle && filters.studyStyle !== 'all' && user.studyStyle !== filters.studyStyle) {
      return false;
    }
    
    return true;
  });
};

/**
 * Helper function to get a text description of compatibility based on score
 * @param score - Compatibility score (0-100)
 * @returns - Text description of compatibility
 */
export const getCompatibilityLabel = (score: number): string => {
  if (score >= 90) return 'Perfect Match';
  if (score >= 80) return 'Excellent Match';
  if (score >= 70) return 'Great Match';
  if (score >= 60) return 'Good Match';
  if (score >= 50) return 'Decent Match';
  if (score >= 40) return 'Fair Match';
  if (score >= 30) return 'Modest Match';
  return 'Low Match';
};

/**
 * Get color for compatibility badge based on score
 * @param score - Compatibility score (0-100)
 * @returns - Tailwind CSS color class
 */
export const getCompatibilityColor = (score: number): string => {
  if (score >= 80) return 'bg-green-500';
  if (score >= 60) return 'bg-green-400';
  if (score >= 50) return 'bg-blue-500';
  if (score >= 40) return 'bg-yellow-500';
  if (score >= 30) return 'bg-orange-500';
  return 'bg-red-500';
};