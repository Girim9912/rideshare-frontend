import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { auth } from '../../firebase';

function RideRequest({ rideId }) {
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const idToken = await auth.currentUser.getIdToken();
        const response = await axios.get(`http://localhost:8080/rides/${rideId}/requests`, {
          headers: { Authorization: `Bearer ${idToken}` }
        });
        setRequests(response.data.results || []);
      } catch (err) {
        setError(err.response?.data?.error || err.message);
      }
    };
    fetchRequests();
  }, [rideId]);

  const handleRespond = async (requestId, action) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await axios.post(
        `http://localhost:8080/rides/${rideId}/requests/${requestId}/respond`,
        { action },
        { headers: { Authorization: `Bearer ${idToken}` } }
      );
      setRequests(requests.filter((req) => req.id !== requestId));
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  return (
    <div className="bg-white p-4 rounded shadow">
      {error && <p className="text-red-500">{error}</p>}
      {requests.map((req) => (
        <div key={req.id} className="mb-2">
          <p>Rider: {req.riderId}</p>
          <p>Seats Requested: {req.seatsRequested}</p>
          <p>Message: {req.message}</p>
          <button
            onClick={() => handleRespond(req.id, 'accept')}
            className="bg-green-500 text-white px-3 py-1 rounded mr-2"
          >
            Accept
          </button>
          <button
            onClick={() => handleRespond(req.id, 'reject')}
            className="bg-red-500 text-white px-3 py-1 rounded"
          >
            Reject
          </button>
        </div>
      ))}
    </div>
  );
}

export default RideRequest;