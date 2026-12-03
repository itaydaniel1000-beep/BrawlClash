// Real-city mode settings.
// GOOGLE_MAPS_KEY: a Google Maps Platform key with the "Map Tiles API" enabled.
// It is visible to anyone who opens the site, so restrict it in Google Cloud Console to
// HTTP referrer https://itaydaniel1000-beep.github.io/* and to the Map Tiles API only.
// It can also be pasted in-game (phone → settings) or passed as ?gkey=... for testing.
export const GOOGLE_MAPS_KEY = '';
// CESIUM_ION_TOKEN: free alternative (no credit card). The same Google Photorealistic 3D Tiles,
// streamed through a free Cesium ion Community account (1,000 sessions a month).
// Create a token at https://ion.cesium.com/tokens and, for safety, limit its "Allowed URLs" to
// https://itaydaniel1000-beep.github.io. Used only when GOOGLE_MAPS_KEY is empty.
export const CESIUM_ION_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IjZuOWM1cGVHbml3akFpazMiLCJqdGkiOiJjMzQ2MzUzOS0yYTg2LTQyODEtYjUyNy01YzZlZWUxNzdlMjMiLCJpZCI6NTYxOTM1LCJzdWIiOiLXkNeiIiwiaXNzIjoiaHR0cHM6Ly9hcGkuY2VzaXVtLmNvbSIsImF1ZCI6InJlYWwtbGlmZS1nYW1lIiwiaWF0IjoxNzk2MzEwNTA3fQ.YtjvqzmEAHYf1d1TGeHSI__krBfYdFepc3iH2hoNIvo';
// Herzl Street, central Rehovot. The game finds the nearest street-level spot around it.
export const CITY = { name: 'רחובות', lat: 31.8945, lon: 34.8090 };
