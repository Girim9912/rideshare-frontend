import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { auth } from '../firebase';

function NearbyUsers({ user }) {
  const [nearbyUsers, setNearbyUsers] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        try {
          const idToken = await auth.currentUser.getIdToken();
          const res = await axios.get('https://rideshare-backend-lusf.onrender.com/users/nearby', {
            params: { lat: position.coords.latitude, lng: position.coords.longitude, radiusKm: 5 },
            headers: { Authorization: `Bearer ${idToken}` }
          });
          setNearbyUsers(res.data.results);
        } catch (err) {
          setError(err.response?.data?.error || err.message);
        }
      }, (geoError) => {
        setError('Geolocation error: ' + geoError.message);
      });
    } else {
      setError('Geolocation not supported');
    }
  }, []);

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-6 text-center">Nearby Friends/Family</h1>
      {error && <p className="text-red-500 text-center">{error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {nearbyUsers.map((u) => (
          <div key={u.id} className="card">
            <p className="font-bold text-lg">{u.name || 'Anonymous'}</p>
            <p>{u.phone || 'No phone'}</p>
            <p>Distance: ~{u.distance} km</p>
            <button className="button-primary mt-4 w-full">Request Ride</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default NearbyUsers;