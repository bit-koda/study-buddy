import React, { useState, useEffect, useCallback } from 'react';
import { db } from '../firebaseConfig';
import type { FirebaseUser, UserProfile } from '../types';
import { calculateCompatibility } from '../utils/fuzzyLogic';
import Card from './common/Card';

interface PartnerFinderProps {
  user: FirebaseUser;
}

interface PartnerWithScore extends UserProfile {
  compatibility: number;
}

const PartnerFinder: React.FC<PartnerFinderProps> = ({ user }) => {
  const [partners, setPartners] = useState<PartnerWithScore[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Fetch current user's profile to get their preferences
      // Fix: Use v8 syntax for doc and getDoc
      const userDocRef = db.collection('users').doc(user.uid);
      const userDocSnap = await userDocRef.get();
      if (!userDocSnap.exists) {
        console.error("Current user profile not found!");
        setLoading(false);
        return;
      }
      const currentUserData = userDocSnap.data() as UserProfile;

      // Fetch all other users from the 'users' collection
      // Fix: Use v8 syntax for collection, query, and getDocs
      const usersCol = db.collection('users');
      const q = usersCol.where('uid', '!=', user.uid);
      const querySnapshot = await q.get();
      
      const potentialPartners = querySnapshot.docs.map(doc => doc.data() as UserProfile);
      
      // Calculate compatibility score for each user and sort them from highest to lowest
      const partnersWithScores = potentialPartners
        .map((partner): PartnerWithScore => ({
          ...partner,
          compatibility: calculateCompatibility(currentUserData, partner),
        }))
        .sort((a, b) => b.compatibility - a.compatibility);

      setPartners(partnersWithScores);

    } catch (error) {
      console.error("Error fetching partners:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full flex-col">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-500"></div>
        <p className="mt-4 text-lg text-slate-600">Finding your best study partners...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8 text-center sm:text-left">
        <h1 className="text-3xl font-bold text-slate-900">Find a Study Partner</h1>
        <p className="mt-2 text-slate-500">
          We've found some study buddies with compatible learning styles and preferences.
        </p>
      </div>
      
      {partners.length === 0 ? (
        <Card>
            <div className="p-8 text-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M15 21a6 6 0 00-9-5.197M15 11a4 4 0 110-5.292M12 4.354a4 4 0 000 5.292" />
                </svg>
                <h3 className="mt-4 text-xl font-semibold text-slate-800">No Partners Found Yet</h3>
                <p className="mt-2 text-slate-500">Check back later as more users join, or try updating your study preferences in Settings.</p>
            </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {partners.map(partner => (
            <Card key={partner.uid} className="flex flex-col hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
              <div className="p-6 flex-1">
                <div className="flex items-center space-x-4">
                  <img src={partner.avatar} alt={partner.name} className="w-16 h-16 rounded-full object-cover"/>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{partner.name}</h3>
                    <p className="text-sm text-indigo-500 font-semibold">
                      {partner.subjectStrength} Focus
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-600 h-20 overflow-hidden text-ellipsis">{partner.bio}</p>
                 <div className="mt-4 space-y-2 text-sm">
                  <div className="flex items-center"><span className="font-semibold w-24 shrink-0">Study Time:</span> <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">{partner.studyTime}</span></div>
                  <div className="flex items-center"><span className="font-semibold w-24 shrink-0">Study Style:</span> <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-medium">{partner.studyStyle}</span></div>
                </div>
              </div>
              <div className="bg-slate-50 p-4 text-center rounded-b-xl border-t border-slate-200">
                <div className="text-lg font-bold text-indigo-600">
                  {partner.compatibility}% Match
                </div>
                <p className="text-xs text-slate-500">Compatibility Score</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default PartnerFinder;