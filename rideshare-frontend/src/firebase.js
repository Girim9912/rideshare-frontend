import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';


// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCzicXnpXFMKu4V3dDMx2JWchTc52RjIcY",
  authDomain: "ride-mama-6ad7a.firebaseapp.com",
  projectId: "ride-mama-6ad7a",
  storageBucket: "ride-mama-6ad7a.firebasestorage.app",
  messagingSenderId: "935767061932",
  appId: "1:935767061932:web:a6aab99ef30f0fe82c3609",
  measurementId: "G-F1GYTWHX72"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);