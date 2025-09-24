import React from 'react';
import CreateRideForm from '../components/Ride/CreateRideForm';

function CreateRide({ user }) {
  if (!user) return <div className="container mx-auto p-4">Please log in.</div>;
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Create a Ride</h1>
      <CreateRideForm user={user} />
    </div>
  );
}

export default CreateRide;