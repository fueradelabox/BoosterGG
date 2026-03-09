import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// TO DO: Replace with your actual Firebase project configuration
// 1. Go to Firebase Console -> big-cabinet-482101-s3
// 2. Project settings -> Add Web App
// 3. Enable Authentication (Email/Password) in the Auth tab
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "big-cabinet-482101-s3.firebaseapp.com",
    projectId: "big-cabinet-482101-s3",
    storageBucket: "big-cabinet-482101-s3.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
