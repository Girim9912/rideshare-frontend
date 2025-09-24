import React from 'react';
import RideRequest from '../components/Ride/RideRequest';

function ManageRequests({ user }) {
  if (!user) return <div className="container mx-auto p-4">Please log in.</div>;
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Manage Ride Requests</h1>
      <p>Placeholder: List of rides and their requests will be shown here.</p>
      {/* Example: <RideRequest rideId="some-ride-id" /> */}
    </div>
  );
}

export default ManageRequests;  