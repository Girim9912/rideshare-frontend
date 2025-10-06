import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import axios from 'axios';
import { auth } from '../../firebase';

const schema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number').optional(),
  isDriver: z.boolean().optional(),
  vehicle: z.object({
    make: z.string().min(1, 'Vehicle make is required'),
    model: z.string().min(1, 'Vehicle model is required'),
    licensePlate: z.string().min(1, 'License plate is required')
  }).optional(),
  fcmToken: z.string().optional()
}).refine((data) => !data.isDriver || (data.vehicle && data.vehicle.make && data.vehicle.model && data.vehicle.licensePlate), {
  message: 'Vehicle details are required for drivers',
  path: ['vehicle']
});

function ProfileForm({ user }) {
  const { register, handleSubmit, formState: { errors }, watch, reset } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { isDriver: false }
  });
  const [error, setError] = React.useState(null);
  const [success, setSuccess] = React.useState(null);
  const isDriver = watch('isDriver');

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const idToken = await auth.currentUser.getIdToken();
        const response = await axios.get('https://rideshare-backend-lusf.onrender.com/profile', {
          headers: { Authorization: `Bearer ${idToken}` }
        });
        reset(response.data);  // Populate form with fetched data
      } catch (err) {
        console.error('Fetch profile error:', err);
      }
    };
    fetchProfile();
  }, [reset]);

  const onSubmit = async (data) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await axios.put('https://rideshare-backend-lusf.onrender.com/profile', data, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      setSuccess('Profile updated successfully!');
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setSuccess(null);
    }
  };

  return (
    <div className="max-w-md mx-auto bg-white p-6 rounded shadow">
      <h2 className="text-xl font-bold mb-4">Update Profile</h2>
      {error && <p className="text-red-500">{error}</p>}
      {success && <p className="text-green-500">{success}</p>}
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="mb-4">
          <input
            {...register('name')}
            type="text"
            placeholder="Name"
            className="w-full p-2 border rounded"
          />
          {errors.name && <p className="text-red-500 text-sm">{errors.name.message}</p>}
        </div>
        <div className="mb-4">
          <input
            {...register('phone')}
            type="tel"
            placeholder="Phone"
            className="w-full p-2 border rounded"
          />
          {errors.phone && <p className="text-red-500 text-sm">{errors.phone.message}</p>}
        </div>
        <label className="flex items-center mb-4">
          <input
            {...register('isDriver')}
            type="checkbox"
            className="mr-2"
          />
          I am a driver
        </label>
        {isDriver && (
          <div>
            <div className="mb-4">
              <input
                {...register('vehicle.make')}
                type="text"
                placeholder="Vehicle Make"
                className="w-full p-2 border rounded"
              />
              {errors.vehicle?.make && <p className="text-red-500 text-sm">{errors.vehicle.make.message}</p>}
            </div>
            <div className="mb-4">
              <input
                {...register('vehicle.model')}
                type="text"
                placeholder="Vehicle Model"
                className="w-full p-2 border rounded"
              />
              {errors.vehicle?.model && <p className="text-red-500 text-sm">{errors.vehicle.model.message}</p>}
            </div>
            <div className="mb-4">
              <input
                {...register('vehicle.licensePlate')}
                type="text"
                placeholder="License Plate"
                className="w-full p-2 border rounded"
              />
              {errors.vehicle?.licensePlate && <p className="text-red-500 text-sm">{errors.vehicle.licensePlate.message}</p>}
            </div>
            {errors.vehicle && <p className="text-red-500 text-sm">{errors.vehicle.message}</p>}
          </div>
        )}
        <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded">
          Save Profile
        </button>
      </form>
    </div>
  );
}

export default ProfileForm;