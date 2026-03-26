import { env } from '../config/env.js';

export interface AddressValidationResult {
    formattedAddress: string;
    confirmationLevel: string;
    isResidential: boolean;
    location?: {
        lat: number;
        lng: number;
    };
}

export class AddressValidationService {
    private readonly baseUrl = 'https://addressvalidation.googleapis.com/v1:validateAddress';

    public async validateAddress(addressLine: string): Promise<AddressValidationResult> {
        const apiKey = env.GOOGLE_MAPS_API_KEY;
        if (!apiKey) {
            throw new Error('GOOGLE_MAPS_API_KEY is missing');
        }

        const url = `${this.baseUrl}?key=${apiKey}`;
        const payload = {
            address: {
                regionCode: "CL",
                addressLines: [addressLine]
            }
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Google Maps Address Validation API error: ${response.status} ${errorText}`);
        }

        const data = (await response.json()) as any;
        const result = data.result;

        if (!result) {
            throw new Error('Invalid response from Address Validation API');
        }

        const payloadResult: AddressValidationResult = {
            formattedAddress: result.address?.formattedAddress || addressLine,
            confirmationLevel: result.verdict?.validationConclusion || 'UNCONFIRMED_COMPONENTS',
            isResidential: result.metadata?.residential === true,
        };

        if (result.geocode?.location) {
            payloadResult.location = {
                lat: result.geocode.location.latitude,
                lng: result.geocode.location.longitude
            };
        }

        return payloadResult;
    }
}

export const addressValidationService = new AddressValidationService();
