import React, { useState, useRef, useEffect, useCallback } from 'react';
import firebase from 'firebase/compat/app';
import type { Chat } from '@google/genai';
import type { ChatMessage, FirebaseUser } from '../types';
import { auth, db } from '../firebaseConfig';
import { getChat, streamChatResponse } from '../services/geminiService';
import Card from './common/Card';

interface AiAssistantProps {
  user: FirebaseUser;
}

const AiAssistant: React.FC<AiAssistantProps> = ({ user }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingMessage, setStreamingMessage] = useState<ChatMessage | null>(null);
  const [input, setInput] = useState<string>('');
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);
  const [isAwaitingResponse, setIsAwaitingResponse] = useState<boolean>(false);
  const chatRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMessage]);

  useEffect(() => {
    if (!user) return;

    chatRef.current = null; // Reset chat session when user changes
    setIsLoadingHistory(true);

    // Debug: Log auth state and token before setting up chat history listener.
    (async () => {
      const currentUser = auth.currentUser;
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          // eslint-disable-next-line no-console
          console.info('[AiAssistant] onSnapshot (messages): attaching listener as authenticated user', { uid: currentUser.uid });
          // eslint-disable-next-line no-console
          console.debug('[AiAssistant] currentIdToken (truncated):', token?.slice(0, 80) + '...');
        } catch (e) {
          // eslint-disable-next-line no-console
          console.warn('[AiAssistant] onSnapshot (messages): failed to get ID token', e);
        }
      } else {
        // eslint-disable-next-line no-console
        console.warn('[AiAssistant] onSnapshot (messages): NO authenticated user (auth.currentUser is null)');
      }
    })();

    // Fix: Use v8 syntax for collection, query, and onSnapshot
    const messagesCol = db.collection('users').doc(user.uid).collection('messages');
    const q = messagesCol.orderBy('timestamp');

    const unsubscribe = q.onSnapshot((snapshot) => {
      const history: ChatMessage[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage));
      setMessages(history);

      // Initialize chat only if it hasn't been done for this user's session yet.
      // This avoids a stale closure bug with isLoadingHistory.
      if (!chatRef.current) {
        const geminiHistory = history.map(msg => ({
          role: msg.role,
          parts: [{ text: msg.text }],
        }));
        chatRef.current = getChat(geminiHistory);
        setIsLoadingHistory(false);
      }
    }, (error) => {
      console.error("Error fetching chat history:", error);
      setIsLoadingHistory(false);
    });

    return () => {
      unsubscribe();
    };
  }, [user]);
  
  const saveMessage = useCallback(async (message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    // Fix: Use v8 syntax for collection, addDoc, and serverTimestamp
    const messagesCol = db.collection('users').doc(user.uid).collection('messages');
    await messagesCol.add({
      ...message,
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
    });
  }, [user.uid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentChat = chatRef.current;
    if (isLoadingHistory || isAwaitingResponse || !input.trim() || !currentChat) return;

    const userMessageText = input;
    setInput('');
    setIsAwaitingResponse(true);
    setStreamingMessage({ role: 'model', text: '' });
    
    await saveMessage({ role: 'user', text: userMessageText });
    
    let fullResponse = '';
    streamChatResponse(
      currentChat,
      userMessageText,
      (chunk) => {
        fullResponse += chunk;
        setStreamingMessage({ role: 'model', text: fullResponse });
      },
      async (error) => {
        await saveMessage({ role: 'model', text: `**Error:** ${error}` });
      },
      async () => {
        if (fullResponse) {
          await saveMessage({ role: 'model', text: fullResponse });
        }
        setIsAwaitingResponse(false);
        setStreamingMessage(null);
      }
    );
  };

  const UserIcon = () => (
      <img className="h-8 w-8 rounded-full object-cover" src={user.photoURL || `https://picsum.photos/seed/${user.uid}/200/200`} alt="User avatar" />
  );
  
  const ModelIcon = () => (
    <div className="h-8 w-8 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold">
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M21.513 6.941L12.52 2.215a1.002 1.002 0 00-1.04 0l-8.992 4.726A1 1 0 002 7.85v4.445a1 1 0 00.5.866l8.513 4.914a2.5 2.5 0 002.474 0l8.513-4.914a1 1 0 00.5-.866V7.85a1 1 0 00-.487-.909zM12 19.273L3 14.49v-4.322l9 4.73v4.575zm0-5.727L4.858 9.274l7.142-3.75 7.142 3.75-8.142 4.273zM21 14.49l-8 4.783v-4.575l9-4.73v4.322z" /></svg>
    </div>
  );

  const allMessages = [...messages, ...(streamingMessage ? [streamingMessage] : [])];
  const isLoading = isLoadingHistory || isAwaitingResponse;

  return (
    <div className="h-full flex flex-col max-w-4xl mx-auto">
      <Card className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 p-6 space-y-6 overflow-y-auto">
          {allMessages.map((msg, index) => (
            <div key={msg.id || `stream-${index}`} className={`flex items-start gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
              {msg.role === 'model' && <ModelIcon />}
              <div className={`max-w-lg px-4 py-3 rounded-2xl ${msg.role === 'user' ? 'bg-indigo-500 text-white rounded-br-none' : 'bg-slate-200 text-slate-800 rounded-bl-none'}`}>
                <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: msg.text.replace(/\n/g, '<br />') }}/>
                {isAwaitingResponse && index === allMessages.length -1 && streamingMessage && <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse inline-block ml-2"></div>}
              </div>
               {msg.role === 'user' && <UserIcon />}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-slate-200">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isLoadingHistory ? "Loading history..." : "Ask your academic question..."}
              className="flex-1 block w-full px-4 py-2 bg-white border border-slate-300 rounded-full shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent sm:text-sm"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="inline-flex items-center justify-center h-10 w-10 rounded-full text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.428A1 1 0 009.02 16.5l-2.618-6.545a1 1 0 011.169-1.409l10 2.857a1 1 0 001.272-1.272l-2.857-10a1 1 0 00-1.15-.395L10.894 2.553z" />
                </svg>
            </button>
          </form>
        </div>
      </Card>
    </div>
  );
};

export default AiAssistant;