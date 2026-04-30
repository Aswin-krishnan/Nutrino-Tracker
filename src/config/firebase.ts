import { initializeApp } from 'firebase/app';
// @ts-ignore
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyAXK4uRHOLOMTB1nJv3LSKbuRbiohKxmLM",
  authDomain: "nutrino-a7526.firebaseapp.com",
  projectId: "nutrino-a7526",
  storageBucket: "nutrino-a7526.firebasestorage.app",
  messagingSenderId: "316192127764",
  appId: "1:316192127764:web:76cbb2743d004ebb23e001",
  measurementId: "G-1LPV4W61JW"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});
export const db = getFirestore(app);
