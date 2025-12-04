import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyB2W9ts-kHjXsYWrRQ2jEtw_bsLRey6PP0",
  authDomain: "iot-video-app.firebaseapp.com",
  projectId: "iot-video-app",
  storageBucket: "iot-video-app.firebasestorage.app",
  messagingSenderId: "129281843294",
  appId: "1:129281843294:web:0275cf6e019f446c56d4cf",
  measurementId: "G-YQHGKNDDF1"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const analytics = getAnalytics(app);

export { app, auth, db, analytics };
