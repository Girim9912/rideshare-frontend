import React, { useEffect, useRef, useState } from 'react';

function GoogleMap({ onSelectLocation }) {
  const mapRef = useRef(null);
  const pickupInputRef = useRef(null);
  const dropoffInputRef = useRef(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let timeout;
    const checkGoogleMaps = (attempts = 10) => {
      if (window.google && window.google.maps && window.google.maps.places) {
        setMapLoaded(true);
        try {
          const map = new window.google.maps.Map(mapRef.current, {
            center: { lat: 37.7749, lng: -122.4194 }, // San Francisco
            zoom: 12
          });

          const pickupAutocomplete = new window.google.maps.places.Autocomplete(pickupInputRef.current);
          const dropoffAutocomplete = new window.google.maps.places.Autocomplete(dropoffInputRef.current);

          pickupAutocomplete.addListener('place_changed', () => {
            const place = pickupAutocomplete.getPlace();
            if (place.geometry) {
              const location = {
                lat: place.geometry.location.lat(),
                lng: place.geometry.location.lng(),
                address: place.formatted_address || ''
              };
              console.log('Pickup selected:', location);
              onSelectLocation('pickup', location);
              map.setCenter(location);
              setError(null);
            } else {
              setError('Please select a valid pickup location from the suggestions');
            }
          });

          dropoffAutocomplete.addListener('place_changed', () => {
            const place = dropoffAutocomplete.getPlace();
            if (place.geometry) {
              const location = {
                lat: place.geometry.location.lat(),
                lng: place.geometry.location.lng(),
                address: place.formatted_address || ''
              };
              console.log('Dropoff selected:', location);
              onSelectLocation('dropoff', location);
              map.setCenter(location);
              setError(null);
            } else {
              setError('Please select a valid dropoff location from the suggestions');
            }
          });
        } catch (err) {
          setError('Failed to initialize map: ' + err.message);
          console.error('Map initialization error:', err);
        }
      } else if (attempts > 0) {
        timeout = setTimeout(() => checkGoogleMaps(attempts - 1), 500);
      } else {
        setError('Google Maps API failed to load. Please check your API key and internet connection.');
      }
    };
    checkGoogleMaps();
    return () => clearTimeout(timeout);
  }, [onSelectLocation]);

  return (
    <div>
      {error && <p className="text-red-500 mb-2">{error}</p>}
      {!mapLoaded && !error && <p className="text-yellow-500 mb-2">Loading Google Maps...</p>}
      <input
        ref={pickupInputRef}
        type="text"
        placeholder="Enter pickup location"
        className="w-full p-2 mb-2 border rounded"
      />
      <input
        ref={dropoffInputRef}
        type="text"
        placeholder="Enter dropoff location"
        className="w-full p-2 mb-4 border rounded"
      />
      <div ref={mapRef} style={{ height: '300px', width: '100%' }}></div>
    </div>
  );
}

export default GoogleMap;