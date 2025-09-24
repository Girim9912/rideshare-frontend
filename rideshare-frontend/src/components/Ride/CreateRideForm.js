import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import axios from 'axios';
import { auth } from '../../firebase';
import GoogleMap from '../Map/GoogleMap';

const schema = z.object({
  pickup: z.object({
    lat: z.number().min(-90, 'Latitude must be between -90 and 90').max(90),
    lng: z.number().min(-180, 'Longitude must be between -180 and 180').max(180),
    address: z.string().optional()
  }),
  dropoff: z.object({
    lat: z.number().min(-90, 'Latitude must be between -90 and 90').max(90),
    lng: z.number().min(-180, 'Longitude must be between -180 and 180').max(180),
    address: z.string().optional()
  }),
  time: z.string().nonempty('Ride time is required'),
  availableSeats: z.number().int().min(1, 'At least 1 seat required'),
  notes: z.string().optional()
});

function CreateRideForm({ user }) {
  const { register, handleSubmit, formState: { errors }, setValue } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      pickup: { lat: 0, lng: 0, address: '' },
      dropoff: { lat: 0, lng: 0, address: '' },
      availableSeats: 1
    }
  });
  const [error, setError] = React.useState(null);
  const [success, setSuccess] = React.useState(null);

  const onSubmit = async (data) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      const payload = {
        pickup: { lat: data.pickup.lat, lng: data.pickup.lng },
        drop: { lat: data.dropoff.lat, lng: data.dropoff.lng },
        pickupAddress: data.pickup.address,
        dropAddress: data.dropoff.address,
        time: new Date(data.time).toISOString(),
        availableSeats: data.availableSeats,
        notes: data.notes
      };
      await axios.post('http://localhost:8080/rides', payload, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      setSuccess('Ride created successfully!');
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setSuccess(null);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white p-6 rounded shadow">
      <h2 className="text-xl font-bold mb-4">Create Ride</h2>
      {error && <p className="text-red-500">{error}</p>}
      {success && <p className="text-green-500">{success}</p>}
      <form onSubmit={handleSubmit(onSubmit)}>
        <GoogleMap
          onSelectLocation={(type, location) => {
            setValue(type === 'pickup' ? 'pickup' : 'dropoff', location);
          }}
        />
        <div className="mb-4">
          <input
            type="text"
            value={watch('pickup.address')}
            readOnly
            placeholder="Pickup Address"
            className="w-full p-2 border rounded"
          />
          {errors.pickup?.lat && <p className="text-red-500 text-sm">{errors.pickup.lat.message}</p>}
          {errors.pickup?.lng && <p className="text-red-500 text-sm">{errors.pickup.lng.message}</p>}
        </div>
        <div className="mb-4">
          <input
            type="text"
            value={watch('dropoff.address')}
            readOnly
            placeholder="Dropoff Address"
            className="w-full p-2 border rounded"
          />
          {errors.dropoff?.lat && <p className="text-red-500 text-sm">{errors.dropoff.lat.message}</p>}
          {errors.dropoff?.lng && <p className="text-red-500 text-sm">{errors.dropoff.lng.message}</p>}
        </div>
        <div className="mb-4">
          <input
            {...register('time')}
            type="datetime-local"
            className="w-full p-2 border rounded"
          />
          {errors.time && <p className="text-red-500 text-sm">{errors.time.message}</p>}
        </div>
        <div className="mb-4">
          <input
            {...register('availableSeats', { valueAsNumber: true })}
            type="number"
            placeholder="Available Seats"
            min="1"
            className="w-full p-2 border rounded"
          />
          {errors.availableSeats && <p className="text-red-500 text-sm">{errors.availableSeats.message}</p>}
        </div>
        <div className="mb-4">
          <textarea
            {...register('notes')}
            placeholder="Notes (e.g., No luggage)"
            className="w-full p-2 border rounded"
          />
        </div>
        <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded">
          Create Ride
        </button>
      </form>
    </div>
  );
}

export default CreateRideForm;