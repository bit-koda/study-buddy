import React, { useState, useEffect } from 'react';
import firebase from 'firebase/compat/app';
import { db } from '../firebaseConfig';
import { createNotification } from '../utils/notificationUtils';
import type { FirebaseUser, Group } from '../types';
import Card from './common/Card';
import CreateGroupModal from './CreateGroupModal';

interface GroupsProps {
  user: FirebaseUser;
  onGroupSelect: (groupId: string) => void;
}

const Groups: React.FC<GroupsProps> = ({ user, onGroupSelect }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    // Fix: Use v8 syntax for collection, query, and onSnapshot
    const groupsCol = db.collection('groups');
    const q = groupsCol.orderBy('createdAt', 'desc');

    const unsubscribe = q.onSnapshot((snapshot) => {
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
    try {
      // Fix: Use v8 syntax for doc, updateDoc, and arrayUnion
      const groupRef = db.collection('groups').doc(groupId);
      
      // First, get the group data to access current members
      const groupDoc = await groupRef.get();
      const groupData = groupDoc.data() as Group;
      
      // Update the group with the new member
      await groupRef.update({
        members: firebase.firestore.FieldValue.arrayUnion(user.uid),
      });

      // Send notifications to all existing members about the new joiner
      if (groupData && groupData.members) {
        const existingMembers = groupData.members.filter((memberId: string) => memberId !== user.uid);
        
        for (const memberId of existingMembers) {
          await createNotification({
            receiverId: memberId,
            type: 'system',
            title: `New member joined ${groupData.name}`,
            message: `${user.displayName || 'Someone'} has joined the group`,
            groupId: groupId,
          });
        }
        console.log(`[Groups] Sent join notifications to ${existingMembers.length} members`);
      }
    } catch (error) {
      console.error('[Groups] Error joining group:', error);
    }
  };

  const handleLeaveGroup = async (groupId: string) => {
    // Fix: Use v8 syntax for doc, updateDoc, and arrayRemove
    const groupRef = db.collection('groups').doc(groupId);
    await groupRef.update({
      members: firebase.firestore.FieldValue.arrayRemove(user.uid),
    });
  };
  
  const handleDeleteGroup = async (groupId: string) => {
    if (window.confirm("Are you sure you want to permanently delete this group?")) {
        try {
            // Fix: Use v8 syntax for doc and deleteDoc
            const groupRef = db.collection('groups').doc(groupId);
            await groupRef.delete();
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

  const myGroups = groups.filter(g => g.members.includes(user.uid));
  const availableGroups = groups.filter(g => !g.members.includes(user.uid));

  const GroupList: React.FC<{title: string, groupList: Group[]}> = ({title, groupList}) => (
      <div>
          <h2 className="text-2xl font-bold text-slate-800 mb-4">{title}</h2>
          {groupList.length === 0 ? (
               <p className="text-slate-500">No groups to show here.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {groupList.map(group => {
                    const isMember = group.members.includes(user.uid);
                    const isCreator = group.createdBy === user.uid;
                    return (
                    <Card key={group.id} 
                        className={`flex flex-col ${isMember ? 'cursor-pointer hover:shadow-lg hover:-translate-y-1' : ''}`}
                        onClick={isMember ? () => onGroupSelect(group.id) : undefined}
                    >
                        <div className="p-6 flex-1">
                        <span className="px-2 py-1 text-xs font-semibold text-indigo-800 bg-indigo-100 rounded-full">{group.subject}</span>
                        <h3 className="mt-3 text-lg font-bold text-slate-900">{group.name}</h3>
                        <p className="mt-2 text-sm text-slate-600 h-16 overflow-hidden text-ellipsis">
                          {group.description && group.description.trim() ? group.description : 'No description provided.'}
                        </p>
                        </div>
                        <div className="bg-slate-50 p-4 flex justify-between items-center rounded-b-xl border-t border-slate-200">
                            <div className="text-sm text-slate-500">
                                <div>{group.members.length} Member{group.members.length !== 1 && 's'}</div>
                                {group.createdAt && (
                                    <div className="text-xs">
                                        Created {new Date(group.createdAt.toDate()).toLocaleDateString()}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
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
      </div>
  )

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
      
      <div className="space-y-12">
        <GroupList title="My Groups" groupList={myGroups} />
        <GroupList title="Available Groups" groupList={availableGroups} />
      </div>
      
      {isModalOpen && <CreateGroupModal user={user} onClose={() => setIsModalOpen(false)} />}
    </div>
  );
};

export default Groups;