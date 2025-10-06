import React from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { auth } from '../firebase';

function ManageRequests({ user }) {
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['requests', user?.uid],
    queryFn: async () => {
      const idToken = await auth.currentUser.getIdToken();
      const response = await axios.get('https://rideshare-backend-lusf.onrender.com/rides/my-rides', {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      const rideIds = response.data.results.map(ride => ride.id);
      const requestsPromises = rideIds.map(rideId =>
        axios.get(`https://rideshare-backend-lusf.onrender.com/rides/${rideId}/requests`, {
          headers: { Authorization: `Bearer ${idToken}` }
        })
      );
      const requestsResponses = await Promise.all(requestsPromises);
      return requestsResponses.flatMap(res => res.data.results);
    },
    enabled: !!user
  });

  const handleRespond = async (rideId, requestId, action) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await axios.post(`https://rideshare-backend-lusf.onrender.com/rides/${rideId}/requests/${requestId}/respond`, { action }, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      alert(`Request ${action}ed!`);
    } catch (err) {
      alert('Failed to respond: ' + (err.response?.data?.error || err.message));
    }
  };

  if (!user) return <p>Please log in.</p>;
  if (isLoading) return <p>Loading...</p>;

  return (
    <div className="container mx-auto p-4">
      <h2 className="text-2xl font-bold mb-4">Manage Ride Requests</h2>
      {requests.map((request) => (
        <div key={request.id} className="bg-white p-4 mb-4 rounded shadow">
          <p>Ride ID: {request.rideId}</p>
          <p>Rider ID: {request.riderId}</p>
          <p>Seats Requested: {request.seatsRequested}</p>
          <p>Message: {request.message || 'None'}</p>
          <p>Status: {request.status}</p>
          {request.status === 'pending' && (
            <>
              <button
                onClick={() => handleRespond(request.rideId, request.id, 'accept')}
                className="bg-green-500 text-white px-3 py-1 rounded mr-2"
              >
                Accept
              </button>
              <button
                onClick={() => handleRespond(request.rideId, request.id, 'reject')}
                className="bg-red-500 text-white px-3 py-1 rounded"
              >
                Reject
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export default ManageRequests;
