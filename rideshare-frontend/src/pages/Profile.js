import React from 'react';
import ProfileForm from '../components/Profile/ProfileForm';

function Profile({ user }) {
  if (!user) return <div className="container mx-auto p-4">Please log in.</div>;
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Profile</h1>
      <ProfileForm user={user} />
    </div>
  );
}

export default Profile;