
// Fix: Use v8 compat imports to resolve module export errors.
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

// 🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥
// IMPORTANT: ACTION REQUIRED!
//
// You are seeing this because you need to replace the placeholder values below
// with your actual Firebase project configuration.
//
// HOW TO GET YOUR CONFIG:
// 1. Go to the Firebase Console: https://console.firebase.google.com/
// 2. Create a new project (or select an existing one).
// 3. In your project, go to Project Settings (click the gear icon ⚙️).
// 4. In the "General" tab, scroll down to "Your apps".
// 5. If you don't have a web app, click the web icon (</>) to create one.
// 6. After creating it, you'll see a `firebaseConfig` object. Copy the values from there.
// 7. Paste the values into the object below.
//
// The app will not work until you do this!
// 🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥

export const firebaseConfig = {
  apiKey: "AIzaSyD94mzizCqDetLcY0HFo4K42H910fySs6E",
  authDomain: "study-ef759.firebaseapp.com",
  projectId: "study-ef759",
  storageBucket: "study-ef759.firebasestorage.app",
  messagingSenderId: "601251848281",
  appId: "1:601251848281:web:33ba2b927f7dc61f99d148",
  measurementId: "G-733GVEZ1B1"
};

// Check if the config is still using placeholder values
export const isFirebaseConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY";

// Initialize Firebase
// Fix: Use v8 style initialization.
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.firestore();
