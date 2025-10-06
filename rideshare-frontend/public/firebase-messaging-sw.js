importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyCzicXnpXFMKu4V3dDMx2JWchTc52RjIcY',
  authDomain: 'ride-mama-6ad7a.firebaseapp.com',
  projectId: 'ride-mama-6ad7a',
  storageBucket: 'ride-mama-6ad7a.firebasestorage.app',
  messagingSenderId: '935767061932',
  appId: '1:935767061932:web:a6aab99ef30f0fe82c3609',
  measurementId: 'G-F1GYTWHX72',
  databaseURL: 'https://ride-mama-6ad7a-default-rtdb.firebaseio.com/'
});

const messaging = firebase.messaging();
