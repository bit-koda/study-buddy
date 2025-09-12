import React, { useState, useEffect, useCallback } from 'react';
import { db } from '../firebaseConfig';
import type { FirebaseUser, UserProfile } from '../types';
import { StudyTime, StudyStyle, SubjectStrength } from '../types';
import Card from './common/Card';
import StudyHistory from './StudyHistory';
import Achievements from './Achievements';
import TestNotifications from './TestNotifications';

// Move these components to top-level so they don't get re-created on every
// render of `Settings`. Re-creating nested component functions causes React
// to unmount/remount them which can make inputs lose focus while typing.
const InputField: React.FC<{
  label: string;
  id: keyof UserProfile;
  type: string;
  value: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
}> = ({ label, id, type, value, onChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>
    <input
      type={type}
      id={String(id)}
      name={String(id)}
      value={value}
      onChange={onChange}
      className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
    />
  </div>
);

const SelectField: React.FC<{
  label: string;
  id: keyof UserProfile;
  value: string | undefined;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  options: string[];
}> = ({ label, id, value, onChange, options }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>
    <select
      id={String(id)}
      name={String(id)}
      value={value ?? ''}
      onChange={onChange}
      className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
    >
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </div>
);

interface SettingsProps {
    user: FirebaseUser;
}

const Settings: React.FC<SettingsProps> = ({ user }) => {
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState('');

  const fetchUserProfile = useCallback(async () => {
    // Fix: Use v8 syntax for doc and getDoc
    const docRef = db.collection('users').doc(user.uid);
    const docSnap = await docRef.get();
    if (docSnap.exists) {
      setProfile(docSnap.data() as UserProfile);
    }
  }, [user.uid]);

  useEffect(() => {
    fetchUserProfile();
  }, [fetchUserProfile]);
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // Use the `name` attribute as the key so it matches form semantics.
    const { name, value } = e.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.debug('[Settings] input change', { name, value });
    }
    setProfile(prev => ({...prev, [name]: value}));
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.currentTarget as HTMLSelectElement;
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.debug('[Settings] select change', { name, value });
    }
    setProfile(prev => ({...prev, [name]: value}));
  };

  const handleSaveChanges = async () => {
    setIsSaving(true);
    setNotification('');
    // Use set with merge so the document is created if it doesn't exist,
    // and we only overwrite provided fields.
    const docRef = db.collection('users').doc(user.uid);
    try {
      await docRef.set(profile, { merge: true });
      setNotification('Profile saved successfully!');
    } catch (error) {
      setNotification('Error saving profile. Please try again.');
      console.error("Error saving document: ", error);
    } finally {
      setIsSaving(false);
      setTimeout(() => setNotification(''), 3000);
    }
  };

  

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <Card>
        <div className="p-6">
          <h2 className="text-xl font-bold text-slate-900">Profile Information</h2>
          <p className="text-slate-500 mt-1">Update your personal details here.</p>
        </div>
        <div className="px-6 pb-6 space-y-4">
      <InputField label="Full Name" id="name" type="text" value={profile.name ?? ''} onChange={handleInputChange} />
      <InputField label="Email Address" id="email" type="email" value={profile.email ?? ''} onChange={handleInputChange} />
             <div>
                <label htmlFor="bio" className="block text-sm font-medium text-slate-700">Bio</label>
                <textarea
                    id="bio"
          name="bio"
          value={profile.bio ?? ''}
          onChange={handleInputChange}
                    rows={3}
                    className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
                />
            </div>
        </div>
      </Card>

      <Card>
        <div className="p-6">
            <h2 className="text-xl font-bold text-slate-900">Study Preferences</h2>
            <p className="text-slate-500 mt-1">Help us find the best study partners for you.</p>
        </div>
        <div className="px-6 pb-6 space-y-4">
            <SelectField label="Preferred Study Time" id="studyTime" value={profile.studyTime} onChange={handleSelectChange} options={Object.values(StudyTime)} />
            <SelectField label="Preferred Study Style" id="studyStyle" value={profile.studyStyle} onChange={handleSelectChange} options={Object.values(StudyStyle)} />
            <SelectField label="Primary Subject Strength" id="subjectStrength" value={profile.subjectStrength} onChange={handleSelectChange} options={Object.values(SubjectStrength)} />
        </div>
      </Card>

      <Card>
        <div className="p-6">
            <div className="flex items-center">
              <div className="bg-green-100 p-2 rounded-full mr-3">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Study Statistics</h2>
                <p className="text-slate-500 mt-1">Your study progress and achievements.</p>
              </div>
            </div>
        </div>
        <div className="px-6 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
              <h3 className="text-sm font-medium text-slate-500">Study Sessions</h3>
              <p className="text-2xl font-bold text-slate-900 mt-1">{profile.studySessions || 0}</p>
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
              <h3 className="text-sm font-medium text-slate-500">Study Hours</h3>
              <p className="text-2xl font-bold text-slate-900 mt-1">{profile.totalStudyHours?.toFixed(1) || '0'}</p>
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
              <h3 className="text-sm font-medium text-slate-500">Current Streak</h3>
              <div className="flex items-center mt-1">
                <p className="text-2xl font-bold text-slate-900">{profile.streak || 0}</p>
                {(profile.streak || 0) > 2 && <span className="ml-2 text-orange-500 text-xl">🔥</span>}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
              <h3 className="text-sm font-medium text-slate-500">Study Level</h3>
              <div className="flex items-center mt-1">
                <p className="text-2xl font-bold text-slate-900">{profile.level || 1}</p>
                <span className="ml-2 text-yellow-500 text-xl">⭐</span>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <p className="text-sm text-slate-500">
              Log your study sessions using the study tracker button on the Partner Finder page to increase your statistics and level up!
            </p>
          </div>
        </div>
      </Card>

      <div className="flex justify-end items-center mb-8">
            {notification && <p className="text-sm text-indigo-600 mr-4">{notification}</p>}
             <button 
                onClick={handleSaveChanges}
                disabled={isSaving}
                className="px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400"
             >
                {isSaving ? 'Saving...' : 'Save All Changes'}
            </button>
      </div>
      
      {/* Section Divider */}
      <div className="border-t border-slate-200 my-10"></div>
      
      {/* Study History Section */}
      <div className="mb-10">
        <div className="flex items-center mb-6">
          <div className="bg-indigo-100 p-2 rounded-full mr-3">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Study History</h2>
        </div>
        <StudyHistory userId={user.uid} />
      </div>
      
      {/* Section Divider */}
      <div className="border-t border-slate-200 my-10"></div>
      
      {/* Achievements Section */}
      <div className="mb-6">
        <div className="flex items-center mb-6">
          <div className="bg-yellow-100 p-2 rounded-full mr-3">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Achievements</h2>
        </div>
        <Achievements 
          studySessions={profile.studySessions} 
          totalStudyHours={profile.totalStudyHours} 
          streak={profile.streak} 
          level={profile.level} 
        />
      </div>
      
      {/* Only show in development mode */}
      {process.env.NODE_ENV === 'development' && (
        <>
          <div className="border-t border-slate-200 my-10"></div>
          <div className="mb-6">
            <div className="flex items-center mb-6">
              <div className="bg-purple-100 p-2 rounded-full mr-3">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">Test Notifications</h2>
            </div>
            <TestNotifications userId={user.uid} />
          </div>
        </>
      )}
    </div>
  );
};

export default Settings;