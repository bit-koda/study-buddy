import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, updateDoc, arrayUnion, arrayRemove, orderBy, deleteDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import type { FirebaseUser, Group } from '../types';
import Card from './common/Card';
import CreateGroupModal from './CreateGroupModal';

interface GroupsProps {
  user: FirebaseUser;
}

const Groups: React.FC<GroupsProps> = ({ user }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    const groupsCol = collection(db, 'groups');
    const q = query(groupsCol, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedGroups = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      } as Group));
      setGroups(fetchedGroups);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching groups:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleJoinGroup = async (groupId: string) => {
    const groupRef = doc(db, 'groups', groupId);
    await updateDoc(groupRef, {
      members: arrayUnion(user.uid),
    });
  };

  const handleLeaveGroup = async (groupId: string) => {
    const groupRef = doc(db, 'groups', groupId);
    await updateDoc(groupRef, {
      members: arrayRemove(user.uid),
    });
  };
  
  const handleDeleteGroup = async (groupId: string) => {
    if (window.confirm("Are you sure you want to permanently delete this group?")) {
        try {
            const groupRef = doc(db, 'groups', groupId);
            await deleteDoc(groupRef);
        } catch (error) {
            console.error("Error deleting group:", error);
            alert("Failed to delete group. Please try again.");
        }
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full flex-col">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-500"></div>
        <p className="mt-4 text-lg text-slate-600">Loading study groups...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8 sm:flex sm:justify-between sm:items-center">
        <div className="text-center sm:text-left">
          <h1 className="text-3xl font-bold text-slate-900">Study Groups</h1>
          <p className="mt-2 text-slate-500">
            Collaborate with peers, share knowledge, and achieve your learning goals together.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex justify-center">
            <button 
                onClick={() => setIsModalOpen(true)}
                className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
                Create Group
            </button>
        </div>
      </div>
      
      {groups.length === 0 ? (
        <Card>
            <div className="p-8 text-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.653-.124-1.282-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.653.124-1.282.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <h3 className="mt-4 text-xl font-semibold text-slate-800">No Groups Found</h3>
                <p className="mt-2 text-slate-500">Be the first to create a group and invite others to join!</p>
            </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map(group => {
            const isMember = group.members.includes(user.uid);
            const isCreator = group.createdBy === user.uid;
            return (
              <Card key={group.id} className="flex flex-col">
                <div className="p-6 flex-1">
                  <span className="px-2 py-1 text-xs font-semibold text-indigo-800 bg-indigo-100 rounded-full">{group.subject}</span>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{group.name}</h3>
                  <p className="mt-2 text-sm text-slate-600 h-16 overflow-hidden text-ellipsis">{group.description || 'No description provided.'}</p>
                </div>
                <div className="bg-slate-50 p-4 flex justify-between items-center rounded-b-xl border-t border-slate-200">
                    <div className="text-sm text-slate-500">
                        {group.members.length} Member{group.members.length !== 1 && 's'}
                    </div>
                    <div className="flex items-center space-x-2">
                        {isCreator && (
                             <button onClick={() => handleDeleteGroup(group.id)} className="px-3 py-1 text-sm font-medium text-red-700 bg-red-100 rounded-md hover:bg-red-200">
                                Delete
                             </button>
                        )}
                        {isMember ? (
                             <button onClick={() => handleLeaveGroup(group.id)} className="px-3 py-1 text-sm font-medium text-slate-700 bg-slate-200 rounded-md hover:bg-slate-300">
                                Leave
                             </button>
                        ) : (
                            <button onClick={() => handleJoinGroup(group.id)} className="px-3 py-1 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700">
                                Join
                            </button>
                        )}
                    </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {isModalOpen && <CreateGroupModal user={user} onClose={() => setIsModalOpen(false)} />}
    </div>
  );
};

export default Groups;