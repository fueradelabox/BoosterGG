import React, { useEffect, useState } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';

interface DirectionsProps {
    origin: google.maps.places.PlaceResult | null;
    destination: google.maps.places.PlaceResult | null;
    onRouteCalculated?: (metrics: { distance: string; duration: string; distanceValue: number; durationValue: number }) => void;
}

const Directions: React.FC<DirectionsProps> = ({ origin, destination, onRouteCalculated }) => {
    const map = useMap();
    const routesLibrary = useMapsLibrary('routes');
    const [directionsService, setDirectionsService] = useState<google.maps.DirectionsService>();
    const [directionsRenderer, setDirectionsRenderer] = useState<google.maps.DirectionsRenderer>();
    const [routes, setRoutes] = useState<google.maps.DirectionsRoute[]>([]);

    useEffect(() => {
        if (!routesLibrary || !map) return;
        setDirectionsService(new routesLibrary.DirectionsService());
        setDirectionsRenderer(new routesLibrary.DirectionsRenderer({ map }));
    }, [routesLibrary, map]);

    useEffect(() => {
        if (!directionsService || !directionsRenderer || !origin || !destination) return;

        if (!origin.geometry?.location || !destination.geometry?.location) return;

        directionsService.route(
            {
                origin: { location: origin.geometry.location },
                destination: { location: destination.geometry.location },
                travelMode: google.maps.TravelMode.DRIVING,
                provideRouteAlternatives: true,
            },
            (response) => {
                if (response?.routes) {
                    directionsRenderer.setDirections(response);
                    setRoutes(response.routes);

                    if (onRouteCalculated && response.routes[0] && response.routes[0].legs[0]) {
                        const leg = response.routes[0].legs[0];
                        onRouteCalculated({
                            distance: leg.distance?.text || '',
                            duration: leg.duration?.text || '',
                            distanceValue: leg.distance?.value || 0,
                            durationValue: leg.duration?.value || 0
                        });
                    }
                }
            }
        );
    }, [directionsService, directionsRenderer, origin, destination, onRouteCalculated]);

    return null;
};

export default Directions;
