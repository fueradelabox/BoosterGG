import React, { useEffect, useState } from 'react';
import { Map, useMap } from '@vis.gl/react-google-maps';
import { decode } from '@googlemaps/polyline-codec';

interface EcoMapProps {
  encodedPolyline?: string;
}

const PolylineComponent = ({ encodedPolyline }: { encodedPolyline: string }) => {
  const map = useMap();
  const [polyline, setPolyline] = useState<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;
    if (!polyline) {
      setPolyline(new google.maps.Polyline({
        strokeColor: '#10b981',
        strokeWeight: 5,
        map,
      }));
    }
    return () => {
      if (polyline) polyline.setMap(null);
    };
  }, [map, polyline]);

  useEffect(() => {
    if (!polyline || !encodedPolyline || !map) return;
    try {
      const decodedTuples = decode(encodedPolyline);
      const pathObjects = decodedTuples.map(tuple => ({ lat: tuple[0], lng: tuple[1] }));
      polyline.setPath(pathObjects);

      // Auto-fit bounds
      if (pathObjects.length > 0) {
        const bounds = new google.maps.LatLngBounds();
        pathObjects.forEach(pos => bounds.extend(pos));
        map.fitBounds(bounds, { top: 40, bottom: 40, left: 40, right: 40 });
      }
    } catch (e) {
      console.error("Error decoding polyline:", e);
    }
  }, [polyline, encodedPolyline, map]);

  return null;
};

export const EcoMap = ({ encodedPolyline }: EcoMapProps) => {
  const defaultCenter = { lat: -35.6751, lng: -71.5430 };
  
  return (
    <div className="w-full h-full rounded-2xl overflow-hidden shadow-xl border border-gray-200">
      <Map
        defaultZoom={5}
        defaultCenter={defaultCenter}
        gestureHandling={'greedy'}
        disableDefaultUI={true}
        mapId="eco-routing-map" // Recommended for modern advanced markers & styling
      >
        {encodedPolyline && <PolylineComponent encodedPolyline={encodedPolyline} />}
      </Map>
    </div>
  );
};
