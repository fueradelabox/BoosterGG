import React, { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';

interface PlaceAutocompleteProps {
    onPlaceSelect: (place: google.maps.places.PlaceResult | null) => void;
    placeholder?: string;
    defaultValue?: string;
    className?: string;
}

const PlaceAutocomplete: React.FC<PlaceAutocompleteProps> = ({
    onPlaceSelect,
    placeholder = 'Buscar dirección...',
    defaultValue = '',
    className = "w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white placeholder-[#6b7280] focus:border-blue-500 focus:outline-none"
}) => {
    const [placeAutocomplete, setPlaceAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const places = useMapsLibrary('places');

    useEffect(() => {
        if (!places || !inputRef.current) return;

        const options = {
            fields: ['geometry', 'name', 'formatted_address'],
            componentRestrictions: { country: 'cl' }, // Restrict to Chile
        };

        setPlaceAutocomplete(new places.Autocomplete(inputRef.current, options));
    }, [places]);

    useEffect(() => {
        if (!placeAutocomplete) return;

        placeAutocomplete.addListener('place_changed', () => {
            const place = placeAutocomplete.getPlace();
            onPlaceSelect(place);
        });
    }, [onPlaceSelect, placeAutocomplete]);

    return (
        <input
            ref={inputRef}
            defaultValue={defaultValue}
            placeholder={placeholder}
            className={className}
        />
    );
};

export default PlaceAutocomplete;
