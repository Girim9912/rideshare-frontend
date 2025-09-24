import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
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
    return () => unsubscribe();
  }, []);

  return (
    <Router>
      <div className="min-h-screen bg-gray-100">
        <nav className="bg-blue-600 text-white p-4">
          <div className="container mx-auto flex justify-between items-center">
            <Link to="/" className="text-xl font-bold">Rideshare</Link>
            <div>
              {user ? (
                <>
                  <Link to="/profile" className="mr-4">Profile</Link>
                  <Link to="/create-ride" className="mr-4">Create Ride</Link>
                  <Link to="/search-rides" className="mr-4">Search Rides</Link>
                  <Link to="/manage-requests" className="mr-4">Manage Requests</Link>
                  <button onClick={() => auth.signOut()} className="bg-red-500 px-3 py-1 rounded">Logout</button>
                </>
              ) : (
                <>
                  <Link to="/login" className="mr-4">Login</Link>
                  <Link to="/signup">Signup</Link>
                </>
              )}
            </div>
          </div>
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
      </div>
    </Router>
  );
}

export default App;