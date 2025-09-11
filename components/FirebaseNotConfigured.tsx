import React from 'react';
import Card from './common/Card';

const FirebaseNotConfigured: React.FC = () => {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
            <div className="w-full max-w-2xl">
                <Card className="p-8">
                    <div className="flex flex-col items-center text-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <h1 className="text-3xl font-bold text-slate-800 mt-4">Configuration Needed</h1>
                        <p className="text-slate-500 mt-2">
                            The Firebase API keys are missing. You need to add your own Firebase project credentials to get the application running.
                        </p>
                    </div>
                    <div className="mt-6 text-left bg-slate-50 p-4 rounded-lg">
                        <h2 className="text-lg font-semibold text-slate-700">What to do:</h2>
                        <ol className="list-decimal list-inside mt-2 space-y-2 text-sm text-slate-600">
                            <li>Open the <code className="bg-slate-200 px-1 py-0.5 rounded">firebaseConfig.ts</code> file in your project.</li>
                            <li>Go to your <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Firebase Console</a> and select your project.</li>
                            <li>Navigate to <strong>Project Settings</strong> (⚙️) &gt; <strong>General</strong>.</li>
                            <li>Scroll down to "Your apps" and find your web app's configuration snippet.</li>
                            <li>Copy the values (<code className="bg-slate-200 px-1 py-0.5 rounded">apiKey</code>, <code className="bg-slate-200 px-1 py-0.5 rounded">authDomain</code>, etc.)</li>
                            <li>Paste them into the <code className="bg-slate-200 px-1 py-0.5 rounded">firebaseConfig</code> object in the file.</li>
                        </ol>
                        <p className="mt-4 text-xs text-slate-500">
                            <strong>Note:</strong> Your Firebase API key for a web app is not a secret. It's safe to be in your client-side code. Security is handled by Firebase Security Rules, not by hiding this key.
                        </p>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default FirebaseNotConfigured;