import React, { useEffect, useState } from 'react';
import { getDatabase, ref, onValue, off } from 'firebase/database';
import RideSearch from '../components/Ride/RideSearch';

function SearchRides({ user }) {
  const [realtimeUpdates, setRealtimeUpdates] = useState({});

  useEffect(() => {
    if (!user) return;

    const db = getDatabase();
    const ridesRef = ref(db, 'rides');
    
    // Listen for real-time updates on all rides
    const unsubscribe = onValue(ridesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        console.log('Real-time ride updates:', data);
        setRealtimeUpdates(data);
      }
    });

    // Cleanup listener on unmount
    return () => {
      off(ridesRef);
    };
  }, [user]);

  if (!user) {
    return <div className="text-center mt-10">Please log in to search rides.</div>;
  }

  return (
    <div className="map-container">
      <RideSearch user={user} realtimeUpdates={realtimeUpdates} />
    </div>
  );
}

export default SearchRides;