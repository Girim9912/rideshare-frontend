import React from 'react';
import CreateRideForm from '../components/Ride/CreateRideForm';

function CreateRide({ user }) {
  if (!user) return <div className="text-center mt-10">Please log in to create a ride.</div>;
  return (
    <div className="map-container">
      <CreateRideForm user={user} />
    </div>
  );
}

export default CreateRide;