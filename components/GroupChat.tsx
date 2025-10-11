import React, { useState, useEffect, useRef } from 'react';
import firebase from 'firebase/compat/app';
import { db } from '../firebaseConfig';
import { createNotification } from '../utils/notificationUtils';
import type { FirebaseUser, Group, GroupChatMessage, UserProfile } from '../types';
import Card from './common/Card';

interface GroupChatProps {
  groupId: string;
  user: FirebaseUser;
  onBack: () => void;
}

const GroupChat: React.FC<GroupChatProps> = ({ groupId, user, onBack }) => {
  const [group, setGroup] = useState<Group | null>(null);
  const [messages, setMessages] = useState<GroupChatMessage[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    setLoading(true);
    // Fix: Use v8 syntax for doc and onSnapshot
    const groupRef = db.collection('groups').doc(groupId);

    const unsubGroup = groupRef.onSnapshot(async (docSnap) => {
      if (docSnap.exists) {
        const groupData = { id: docSnap.id, ...docSnap.data() } as Group;
        setGroup(groupData);

        // Fetch member profiles
        // Fix: Use v8 syntax for doc and getDoc
        const memberPromises = groupData.members.map(uid => db.collection('users').doc(uid).get());
        const memberDocs = await Promise.all(memberPromises);
        const memberProfiles = memberDocs
          .filter(doc => doc.exists)
          .map(mdoc => ({ uid: mdoc.id, ...mdoc.data() } as UserProfile));
        setMembers(memberProfiles);
      } else {
        console.error("Group not found!");
      }
      setLoading(false);
    }, (error) => {
        console.error("Error fetching group details:", error);
        setLoading(false); // Ensure loading stops on error
    });

    // Fix: Use v8 syntax for collection, query, and onSnapshot
    const messagesRef = db.collection('groups').doc(groupId).collection('messages');
    const q = messagesRef.orderBy('timestamp');
    const unsubMessages = q.onSnapshot((snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GroupChatMessage));
      setMessages(msgs);
    });

    return () => {
      unsubGroup();
      unsubMessages();
    };
  }, [groupId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      // Fix: Use v8 syntax for collection, addDoc, and serverTimestamp
      const messagesRef = db.collection('groups').doc(groupId).collection('messages');
      await messagesRef.add({
        groupId,
        senderId: user.uid,
        senderName: user.displayName || 'Anonymous',
        senderAvatar: user.photoURL || `https://picsum.photos/seed/${user.uid}/200/200`,
        text: newMessage,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      });

      // Send notifications to all group members except sender
      if (group && group.members) {
        const memberIds = group.members.filter((memberId: string) => memberId !== user.uid);
        
        // Create notification for each group member
        for (const memberId of memberIds) {
          await createNotification({
            receiverId: memberId,
            type: 'message',
            title: `New message in ${group.name}`,
            message: `${user.displayName || 'Someone'}: ${newMessage.length > 50 ? newMessage.substring(0, 50) + '...' : newMessage}`,
            groupId: groupId,
          });
        }
        console.log(`[GroupChat] Sent notifications to ${memberIds.length} members`);
      }

      setNewMessage('');
    } catch (error) {
      console.error('[GroupChat] Error sending message:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (!group) {
    return <div className="text-center">Group not found. <button onClick={onBack} className="text-indigo-500 underline">Go Back</button></div>;
  }

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6">
       <button onClick={onBack} className="lg:hidden flex items-center mb-4 text-sm font-medium text-indigo-600 hover:text-indigo-800">
         <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        Back to Groups
       </button>
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        <Card className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-xl font-bold text-slate-900">{group.name}</h2>
            <p className="text-sm text-slate-500">{group.subject}</p>
          </div>
          <div className="flex-1 p-6 space-y-4 overflow-y-auto">
            {messages.map((msg, index) => (
              <div key={msg.id || `msg-${index}-${msg.senderId}`} className={`flex items-start gap-3 ${msg.senderId === user.uid ? 'justify-end' : ''}`}>
                 {msg.senderId !== user.uid && <img src={msg.senderAvatar} alt={msg.senderName} className="h-8 w-8 rounded-full object-cover" />}
                <div>
                    {msg.senderId !== user.uid && <p className="text-xs text-slate-500 mb-0.5">{msg.senderName}</p>}
                    <div className={`max-w-md px-4 py-2 rounded-2xl ${msg.senderId === user.uid ? 'bg-indigo-500 text-white rounded-br-none' : 'bg-slate-200 text-slate-800 rounded-bl-none'}`}>
                        <p className="text-sm">{msg.text}</p>
                    </div>
                </div>
                 {msg.senderId === user.uid && <img src={msg.senderAvatar} alt={msg.senderName} className="h-8 w-8 rounded-full object-cover" />}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className="p-4 border-t border-slate-200">
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 block w-full px-4 py-2 bg-white border border-slate-300 rounded-full shadow-sm"
              />
              <button type="submit" className="inline-flex items-center justify-center h-10 w-10 rounded-full text-white bg-indigo-600 hover:bg-indigo-700">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.428A1 1 0 009.02 16.5l-2.618-6.545a1 1 0 011.169-1.409l10 2.857a1 1 0 001.272-1.272l-2.857-10a1 1 0 00-1.15-.395L10.894 2.553z" /></svg>
              </button>
            </form>
          </div>
        </Card>
      </div>

      {/* Side Panel */}
      <div className="w-full lg:w-72 lg:flex-shrink-0">
        <Card>
            <div className="p-4 border-b border-slate-200">
                 <button onClick={onBack} className="hidden lg:flex items-center mb-4 text-sm font-medium text-indigo-600 hover:text-indigo-800">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    Back to Groups
                 </button>
                <h3 className="text-lg font-bold text-slate-900">Members ({members.length})</h3>
            </div>
            <div className="p-4 space-y-3">
                {members.map((member, index) => (
                    <div key={member.uid || `member-${index}`} className="flex items-center gap-3">
                        <img src={member.avatar} alt={member.name} className="h-8 w-8 rounded-full object-cover" />
                        <span className="text-sm font-medium text-slate-700">{member.name}</span>
                    </div>
                ))}
            </div>
        </Card>
      </div>
    </div>
  );
};

export default GroupChat;