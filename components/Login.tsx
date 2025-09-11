
import React, { useState } from 'react';
// Fix: Remove v9 auth and firestore imports as methods will be called on the service objects directly.
import { auth, db } from '../firebaseConfig';
import Card from './common/Card';
import { StudyTime, StudyStyle, SubjectStrength } from '../types';

const Login: React.FC = () => {
  const [isLoginView, setIsLoginView] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLoginView) {
        // Fix: Use v8-style signInWithEmailAndPassword method.
        await auth.signInWithEmailAndPassword(email, password);
      } else {
        // Fix: Use v8-style createUserWithEmailAndPassword method.
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        if (!user) {
          throw new Error("User creation failed.");
        }
        // Fix: Use v8-style updateProfile method on the user object.
        await user.updateProfile({ displayName: name });

        // Create user profile in Firestore
        // Fix: Use v8-style Firestore set method.
        await db.collection("users").doc(user.uid).set({
          uid: user.uid,
          name,
          email: user.email,
          avatar: `https://picsum.photos/seed/${user.uid}/200/200`,
          bio: 'New Study Buddy looking to learn!',
          studyTime: StudyTime.Afternoon,
          studyStyle: StudyStyle.Mixed,
          subjectStrength: SubjectStrength.STEM,
        });
      }
    } catch (err: any) {
      setError(err.message.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  const GraduationCapIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-indigo-500" viewBox="0 0 24 24" fill="currentColor">
      <path d="M21.513 6.941L12.52 2.215a1.002 1.002 0 00-1.04 0l-8.992 4.726A1 1 0 002 7.85v4.445a1 1 0 00.5.866l8.513 4.914a2.5 2.5 0 002.474 0l8.513-4.914a1 1 0 00.5-.866V7.85a1 1 0 00-.487-.909zm-9.513 12.332L3 14.49v-4.322l9 4.73v4.575zm0-5.727L4.858 9.274l7.142-3.75 7.142 3.75-8.142 4.273zM21 14.49l-8 4.783v-4.575l9-4.73v4.322z" />
      <path d="M22 13.856v4.644a1.5 1.5 0 01-1.5 1.5h-1a1.5 1.5 0 01-1.5-1.5v-3.5a.5.5 0 01.5-.5h2a.5.5 0 01.5.5v.356z" />
    </svg>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md">
        <Card className="p-8">
          <div className="flex flex-col items-center mb-6">
            <GraduationCapIcon />
            <h1 className="text-3xl font-bold text-slate-800 mt-4">Study Buddy AI</h1>
            <p className="text-slate-500 mt-1">
              {isLoginView ? 'Login to your secure portal' : 'Create your account'}
            </p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLoginView && (
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-700">Full Name</label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
                  placeholder="Jane Doe"
                />
              </div>
            )}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email Address</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">Password</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-slate-900"
                placeholder="••••••••"
              />
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}
            
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors disabled:bg-indigo-400"
            >
              {loading ? (isLoginView ? 'Signing In...' : 'Creating Account...') : (isLoginView ? 'Sign In' : 'Sign Up')}
            </button>
            <p className="text-center text-sm text-slate-500">
              {isLoginView ? "Don't have an account?" : "Already have an account?"}{' '}
              <button type="button" onClick={() => setIsLoginView(!isLoginView)} className="font-medium text-indigo-600 hover:text-indigo-500">
                 {isLoginView ? 'Sign Up' : 'Sign In'}
              </button>
            </p>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default Login;
