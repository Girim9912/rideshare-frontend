import React from 'react';
import RideSearch from '../components/Ride/RideSearch';

function SearchRides({ user }) {
  if (!user) return <div className="container mx-auto p-4">Please log in.</div>;
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Search Rides</h1>
      <RideSearch user={user} />
    </div>
  );
}

export default SearchRides;