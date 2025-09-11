import React, { useState, useEffect, useCallback } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import type { FirebaseUser, UserProfile } from '../types';
import Card from './common/Card';

interface SettingsProps {
    user: FirebaseUser;
}

const Settings: React.FC<SettingsProps> = ({ user }) => {
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState('');

  const fetchUserProfile = useCallback(async () => {
    const docRef = doc(db, 'users', user.uid);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      setProfile(docSnap.data() as UserProfile);
    }
  }, [user.uid]);

  useEffect(() => {
    fetchUserProfile();
  }, [fetchUserProfile]);
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setProfile(prev => ({...prev, [id]: value}));
  };

  const handleSaveChanges = async () => {
      setIsSaving(true);
      setNotification('');
      const docRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(docRef, profile);
        setNotification('Profile saved successfully!');
      } catch (error) {
        setNotification('Error saving profile. Please try again.');
        console.error("Error updating document: ", error);
      } finally {
        setIsSaving(false);
        setTimeout(() => setNotification(''), 3000);
      }
  };

  const InputField: React.FC<{label: string, id: string, type: string, value: string | undefined, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void}> = ({label, id, type, value, onChange}) => (
      <div>
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>
        <input
          type={type}
          id={id}
          value={value || ''}
          onChange={onChange}
          className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
        />
      </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <Card>
        <div className="p-6">
          <h2 className="text-xl font-bold text-slate-900">Profile Information</h2>
          <p className="text-slate-500 mt-1">Update your personal details and study preferences here.</p>
        </div>
        <div className="px-6 pb-6 space-y-4">
            <InputField label="Full Name" id="name" type="text" value={profile.name} onChange={handleInputChange} />
            <InputField label="Email Address" id="email" type="email" value={profile.email} onChange={handleInputChange} />
             <div>
                <label htmlFor="bio" className="block text-sm font-medium text-slate-700">Bio</label>
                <textarea
                    id="bio"
                    value={profile.bio || ''}
                    onChange={handleInputChange}
                    rows={3}
                    className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
                />
            </div>
        </div>
        <div className="bg-slate-50 px-6 py-4 flex justify-between items-center rounded-b-xl">
             {notification && <p className="text-sm text-indigo-600">{notification}</p>}
             <button 
                onClick={handleSaveChanges}
                disabled={isSaving}
                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400"
             >
                {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
        </div>
      </Card>
    </div>
  );
};

export default Settings;