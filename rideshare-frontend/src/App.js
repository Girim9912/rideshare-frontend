import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { auth } from './firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import axios from 'axios';
import Home from './pages/Home';
import Profile from './pages/Profile';
import CreateRide from './pages/CreateRide';
import SearchRides from './pages/SearchRides';
import ManageRequests from './pages/ManageRequests';
import Login from './components/Auth/Login';
import Signup from './components/Auth/Signup';
import './styles.css';

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    // Initialize FCM
    const messaging = getMessaging();
    getToken(messaging, { vapidKey: 'sBQzZU8JvPZ_vmrPaPb5sBnWWZdGkr8t0sFiAwkSiT8' }).then((token) => {
      if (token && user) {
        // Send token to backend
        auth.currentUser.getIdToken().then((idToken) => {
          axios.put('https://rideshare-backend-lusf.onrender.com/profile', { fcmToken: token }, {
            headers: { Authorization: `Bearer ${idToken}` }
          });
        });
      }
    }).catch((err) => console.error('FCM token error:', err));

    onMessage(messaging, (payload) => {
      alert(payload.notification.body);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <Router>
      <nav className="bg-blue-600 p-4 text-white">
        <Link to="/" className="mr-4">Home</Link>
        {user ? (
          <>
            <Link to="/profile" className="mr-4">Profile</Link>
            <Link to="/create-ride" className="mr-4">Create Ride</Link>
            <Link to="/search-rides" className="mr-4">Search Rides</Link>
            <Link to="/manage-requests" className="mr-4">Manage Requests</Link>
            <button onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login" className="mr-4">Login</Link>
            <Link to="/signup" className="mr-4">Signup</Link>
          </>
        )}
      </nav>
      <Routes>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/profile" element={<Profile user={user} />} />
        <Route path="/create-ride" element={<CreateRide user={user} />} />
        <Route path="/search-rides" element={<SearchRides user={user} />} />
        <Route path="/manage-requests" element={<ManageRequests user={user} />} />
      </Routes>
    </Router>
  );
}

export default App;