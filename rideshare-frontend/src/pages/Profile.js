import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import axios from 'axios';
import { auth, getFCMToken } from '../firebase';
import { useQuery } from '@tanstack/react-query';

const schema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number').optional(),
  isDriver: z.boolean().optional(),
  vehicle: z
    .object({
      make: z.string().min(1, 'Make is required'),
      model: z.string().min(1, 'Model is required'),
      licensePlate: z.string().min(1, 'License plate is required')
    })
    .optional()
});

function Profile({ user }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema)
  });

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', user?.uid],
    queryFn: async () => {
      const idToken = await auth.currentUser.getIdToken();
      const response = await axios.get('https://rideshare-backend-lusf.onrender.com/profile', {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      return response.data;
    },
    enabled: !!user
  });

  const onSubmit = async (data) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await axios.put('https://rideshare-backend-lusf.onrender.com/profile', data, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      const fcmToken = await getFCMToken();
      if (fcmToken) {
        await axios.put('https://rideshare-backend-lusf.onrender.com/profile', { fcmToken }, {
          headers: { Authorization: `Bearer ${idToken}` }
        });
      }
      alert('Profile updated!');
    } catch (err) {
      alert('Failed to update profile: ' + err.message);
    }
  };

  if (isLoading) return <p>Loading...</p>;
  if (!user) return <p>Please log in.</p>;

  return (
    <div className="container mx-auto p-4">
      <h2 className="text-2xl font-bold mb-4">Profile</h2>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="mb-4">
          <label>Name</label>
          <input
            {...register('name')}
            defaultValue={profile?.name}
            className="w-full p-2 border rounded"
          />
          {errors.name && <p className="text-red-500">{errors.name.message}</p>}
        </div>
        <div className="mb-4">
          <label>Phone</label>
          <input
            {...register('phone')}
            defaultValue={profile?.phone}
            className="w-full p-2 border rounded"
          />
          {errors.phone && <p className="text-red-500">{errors.phone.message}</p>}
        </div>
        <div className="mb-4">
          <label>
            <input
              type="checkbox"
              {...register('isDriver')}
              defaultChecked={profile?.isDriver}
            />
            I am a driver
          </label>
        </div>
        {profile?.isDriver && (
          <div className="mb-4">
            <label>Vehicle Make</label>
            <input
              {...register('vehicle.make')}
              defaultValue={profile?.vehicle?.make}
              className="w-full p-2 border rounded"
            />
            {errors.vehicle?.make && <p className="text-red-500">{errors.vehicle.make.message}</p>}
            <label>Vehicle Model</label>
            <input
              {...register('vehicle.model')}
              defaultValue={profile?.vehicle?.model}
              className="w-full p-2 border rounded"
            />
            {errors.vehicle?.model && <p className="text-red-500">{errors.vehicle.model.message}</p>}
            <label>License Plate</label>
            <input
              {...register('vehicle.licensePlate')}
              defaultValue={profile?.vehicle?.licensePlate}
              className="w-full p-2 border rounded"
            />
            {errors.vehicle?.licensePlate && <p className="text-red-500">{errors.vehicle.licensePlate.message}</p>}
          </div>
        )}
        <button type="submit" className="bg-blue-600 text-white p-2 rounded">
          Update Profile
        </button>
      </form>
    </div>
  );
}

export default Profile;
