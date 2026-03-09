import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// TO DO: Replace with your actual Firebase project configuration
// 1. Go to Firebase Console -> big-cabinet-482101-s3
// 2. Project settings -> Add Web App
// 3. Enable Authentication (Email/Password) in the Auth tab
const firebaseConfig = {
    apiKey: "AIzaSyDYbnnFA_KgtzhYO8Xbp5L14yflqNjtl0g",
    authDomain: "big-cabinet-482101-s3.firebaseapp.com",
    projectId: "big-cabinet-482101-s3",
    storageBucket: "big-cabinet-482101-s3.firebasestorage.app",
    messagingSenderId: "448545840272",
    appId: "1:448545840272:web:0baeea7648c5b8e2fd0c15",
    measurementId: "G-PQY0PPVKHT"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
