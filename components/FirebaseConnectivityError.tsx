
import React from 'react';
import Card from './common/Card';

interface FirebaseConnectivityErrorProps {
    message: string;
    onRetry: () => void;
    isRetrying: boolean;
}

const FirebaseConnectivityError: React.FC<FirebaseConnectivityErrorProps> = ({ message, onRetry, isRetrying }) => {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
            <div className="w-full max-w-2xl">
                <Card className="p-8">
                    <div className="flex flex-col items-center text-center">
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.136 11.886a9.75 9.75 0 0113.728 0M3 3l18 18" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a.75.75 0 100-1.5.75.75 0 000 1.5z" />
                        </svg>
                        <h1 className="text-3xl font-bold text-slate-800 mt-4">Database Connection Error</h1>
                        <p className="text-slate-500 mt-2">
                           {message}
                        </p>
                    </div>
                    <div className="mt-6 text-left bg-slate-50 p-4 rounded-lg">
                        <h2 className="text-lg font-semibold text-slate-700">How to Fix:</h2>
                        <ol className="list-decimal list-inside mt-2 space-y-2 text-sm text-slate-600">
                            <li>Go to the <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Firebase Console</a> and select your project (<code className="bg-slate-200 px-1 py-0.5 rounded">study-ef759</code>).</li>
                            <li>In the left-side menu, navigate to <strong>Build &gt; Firestore Database</strong>.</li>
                            <li>Click the <strong>Create database</strong> button.</li>
                            <li>Choose to start in <strong>Production mode</strong> (recommended) and click Next.</li>
                            <li>Select a Cloud Firestore location (choose one close to your users) and click <strong>Enable</strong>.</li>
                            <li>Once the database is created, you may need to adjust your <a href="https://firebase.google.com/docs/firestore/security/get-started" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Security Rules</a> to allow reads and writes for your app.</li>
                            <li>After enabling Firestore, click the retry button below.</li>
                        </ol>
                    </div>
                    <div className="mt-8 text-center">
                        <button 
                            onClick={onRetry}
                            disabled={isRetrying}
                            className="inline-flex items-center justify-center px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 transition-colors"
                        >
                            {isRetrying ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Retrying...
                                </>
                            ) : (
                                'Retry Connection'
                            )}
                        </button>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default FirebaseConnectivityError;
