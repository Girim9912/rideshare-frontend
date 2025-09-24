import React, { useEffect, useRef } from 'react';

function GoogleMap({ onSelectLocation }) {
  const mapRef = useRef(null);
  const pickupInputRef = useRef(null);
  const dropoffInputRef = useRef(null);

  useEffect(() => {
    const map = new window.google.maps.Map(mapRef.current, {
      center: { lat: 37.7749, lng: -122.4194 }, // Default: San Francisco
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
          address: place.formatted_address
        };
        onSelectLocation('pickup', location);
        map.setCenter(location);
      }
    });

    dropoffAutocomplete.addListener('place_changed', () => {
      const place = dropoffAutocomplete.getPlace();
      if (place.geometry) {
        const location = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
          address: place.formatted_address
        };
        onSelectLocation('dropoff', location);
        map.setCenter(location);
      }
    });
  }, [onSelectLocation]);

  return (
    <div>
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