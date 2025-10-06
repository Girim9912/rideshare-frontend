import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { auth } from '../firebase';

function RideHistory({ user }) {
  const navigate = useNavigate();
  const [rides, setRides] = useState([]);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!user) {
        navigate('/login');
        return;
      }
      try {
        setLoading(true);
        const idToken = await user.getIdToken();
        
        // Fetch user's rides (as driver or rider)
        const ridesRes = await axios.get('https://rideshare-backend-lusf.onrender.com/rides/search', {
          params: { lat: 0, lng: 0, radiusKm: 10000, minSeats: 0 },
          headers: { Authorization: `Bearer ${idToken}` }
        });
        const userRides = ridesRes.data.results.filter(
          ride => ride.driverId === user.uid || ride.riders?.includes(user.uid)
        );
        setRides(userRides);

        // Fetch user's ride requests (as rider)
        const requestsRes = await axios.get('https://rideshare-backend-lusf.onrender.com/rideRequests', {
          params: { riderId: user.uid },
          headers: { Authorization: `Bearer ${idToken}` }
        });
        setRequests(requestsRes.data.results || []);
      } catch (err) {
        setError(err.response?.data?.error || err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, navigate]);

  if (loading) return <div className="text-center mt-10">Loading ride history...</div>;

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-6 text-center">Ride History</h1>
      {error && <p className="text-red-500 text-center mb-4">{error}</p>}
      
      <div className="grid md:grid-cols-2 gap-6">
        {/* Rides Section */}
        <div>
          <h2 className="text-xl font-bold mb-4">Your Rides</h2>
          {rides.length === 0 ? (
            <p className="text-gray-500">No rides found</p>
          ) : (
            rides.map((ride) => (
              <div key={ride.id} className="card mb-4">
                <p className="font-bold">From: {ride.pickupAddress || 'N/A'}</p>
                <p>To: {ride.dropAddress || 'N/A'}</p>
                <p>Time: {new Date(ride.time).toLocaleString()}</p>
                <p>Status: {ride.status}</p>
                {ride.routeInfo && <p>Distance: {ride.routeInfo.distanceText}</p>}
              </div>
            ))
          )}
        </div>

        {/* Requests Section */}
        <div>
          <h2 className="text-xl font-bold mb-4">Your Ride Requests</h2>
          {requests.length === 0 ? (
            <p className="text-gray-500">No requests found</p>
          ) : (
            requests.map((req) => (
              <div key={req.id} className="card mb-4">
                <p>Ride ID: {req.rideId}</p>
                <p>Seats Requested: {req.seatsRequested}</p>
                <p>Status: {req.status}</p>
                <p>Created: {new Date(req.createdAt.toDate()).toLocaleString()}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default RideHistory;