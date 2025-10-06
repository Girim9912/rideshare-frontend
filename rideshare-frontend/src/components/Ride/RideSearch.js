import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import axios from 'axios';
import { auth } from '../../firebase';
import GoogleMap from '../Map/GoogleMap';

const schema = z.object({
  lat: z.number().min(-90, 'Latitude must be between -90 and 90').max(90),
  lng: z.number().min(-180, 'Longitude must be between -180 and 180').max(180),
  radiusKm: z.number().min(1, 'Radius must be at least 1 km').default(10),
  minSeats: z.number().int().min(1, 'At least 1 seat required').default(1)
});

function RideSearch({ user }) {
  const { register, handleSubmit, formState: { errors }, setValue } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { radiusKm: 10, minSeats: 1 }
  });
  const [rides, setRides] = useState([]);
  const [error, setError] = useState(null);
  const [naturalQuery, setNaturalQuery] = useState('');

  const onSubmit = async (data) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      let response;
      if (naturalQuery) {
        response = await axios.post('https://rideshare-backend-lusf.onrender.com/rides/natural-search', { query: naturalQuery }, {
          headers: { Authorization: `Bearer ${idToken}` }
        });
      } else {
        response = await axios.get('https://rideshare-backend-lusf.onrender.com/rides/search', {
          params: data,
          headers: { Authorization: `Bearer ${idToken}` }
        });
      }
      setRides(response.data.results);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleRequest = async (rideId) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await axios.post(`https://rideshare-backend-lusf.onrender.com/rides/${rideId}/request`, { seatsRequested: 1 }, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      alert('Ride request sent!');
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  return (
    <div className="container mx-auto p-4">
      <h2 className="text-2xl font-bold mb-4">Search Rides</h2>
      {error && <p className="text-red-500">{error}</p>}
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="mb-4">
          <input
            type="text"
            placeholder="Natural search (e.g., rides from NYC to Boston)"
            onChange={(e) => setNaturalQuery(e.target.value)}
            className="w-full p-2 mb-4 border rounded"
          />
        </div>
        <GoogleMap
          key="search-ride-map"
          onSelectLocation={(_, location) => {
            setValue('lat', location.lat);
            setValue('lng', location.lng);
          }}
        />
        <div className="mb-4">
          <input
            type="text"
            readOnly
            placeholder="Search Location"
            className="w-full p-2 border rounded"
          />
          {errors.lat && <p className="text-red-500 text-sm">{errors.lat.message}</p>}
          {errors.lng && <p className="text-red-500 text-sm">{errors.lng.message}</p>}
        </div>
        <div className="mb-4">
          <input
            {...register('radiusKm', { valueAsNumber: true })}
            type="number"
            placeholder="Radius (km)"
            min="1"
            className="w-full p-2 border rounded"
          />
          {errors.radiusKm && <p className="text-red-500 text-sm">{errors.radiusKm.message}</p>}
        </div>
        <div className="mb-4">
          <input
            {...register('minSeats', { valueAsNumber: true })}
            type="number"
            placeholder="Minimum Seats"
            min="1"
            className="w-full p-2 border rounded"
          />
          {errors.minSeats && <p className="text-red-500 text-sm">{errors.minSeats.message}</p>}
        </div>
        <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded mb-4">
          Search
        </button>
      </form>
      <div>
        {rides.map((ride) => (
          <div key={ride.id} className="bg-white p-4 mb-4 rounded shadow">
            <p>From: {ride.pickupAddress}</p>
            <p>To: {ride.dropAddress}</p>
            <p>Time: {new Date(ride.time).toLocaleString()}</p>
            <p>Seats: {ride.availableSeats}</p>
            <button
              onClick={() => handleRequest(ride.id)}
              className="bg-green-500 text-white px-3 py-1 rounded"
            >
              Request Ride
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default RideSearch;