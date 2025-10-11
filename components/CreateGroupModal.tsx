import React, { useState } from 'react';
import firebase from 'firebase/compat/app';
import { db } from '../firebaseConfig';
import type { FirebaseUser } from '../types';
import Card from './common/Card';
import { SubjectStrength } from '../types';

interface CreateGroupModalProps {
  user: FirebaseUser;
  onClose: () => void;
}

const CreateGroupModal: React.FC<CreateGroupModalProps> = ({ user, onClose }) => {
  const [groupName, setGroupName] = useState('');
  const [subject, setSubject] = useState(SubjectStrength.STEM);
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || !subject.trim()) {
      setError('Group name and subject are required.');
      return;
    }
    setError('');
    setIsCreating(true);

    try {
      // Fix: Use v8 syntax for collection and add
      const docRef = await db.collection('groups').add({
        name: groupName.trim(),
        subject: subject.trim(),
        description: description.trim(),
        createdBy: user.uid,
        members: [user.uid],
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      // Reset form
      setGroupName('');
      setSubject(SubjectStrength.STEM);
      setDescription('');
      onClose();
    } catch (err) {
      console.error("Error creating group:", err);
      setError("Failed to create group. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
          <div
            className="fixed inset-0 backdrop-blur-sm bg-white/30 z-50 flex justify-center items-center"
            onClick={onClose}
          >
          <Card
            className="w-full max-w-lg p-6 relative border-2 border-gray-300 shadow-2xl"
            onClick={(event: React.MouseEvent<HTMLDivElement>) => event.stopPropagation()}
          >
            <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            </button>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Create a New Study Group</h2>
            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
            <label htmlFor="groupName" className="block text-sm font-medium text-slate-700">Group Name</label>
            <input
              id="groupName"
              type="text"
              value={groupName}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => setGroupName(event.target.value)}
              required
              className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm"
            />
              </div>
              <div>
            <label htmlFor="subject" className="block text-sm font-medium text-slate-700">Subject</label>
            <select
                id="subject"
                value={subject}
                onChange={(event: React.ChangeEvent<HTMLSelectElement>) => setSubject(event.target.value as SubjectStrength)}
                className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm"
            >
                {Object.values(SubjectStrength).map((subjectOption: SubjectStrength) => <option key={subjectOption} value={subjectOption}>{subjectOption}</option>)}
            </select>
              </div>
              <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-700">Description <span className="text-slate-500">(Optional)</span></label>
            <textarea
              id="description"
              value={description}
              onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(event.target.value)}
              rows={3}
              placeholder="Describe your study group goals, meeting schedule, or what members should expect..."
              className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            />
            <p className="mt-1 text-xs text-slate-500">Help others understand what your group is about</p>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <div className="flex justify-end pt-2">
            <button type="button" onClick={onClose} className="mr-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200">
              Cancel
            </button>
            <button type="submit" disabled={isCreating} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-indigo-400">
              {isCreating ? 'Creating...' : 'Create Group'}
            </button>
              </div>
            </form>
          </Card>
    </div>

  );
};

export default CreateGroupModal;