// Change the service name here and it updates everywhere in the demo.
export const SERVICE_NAME = 'Cool Paws';
export const CREW_NAME = 'Cool Paws crew';
export const COUNTY_NAME = 'Santa Clara County';

// Temperature (°F) at which the demo treats the day as an extreme heat event.
export const EXTREME_HEAT_F = 100;

export const TRADES = [
  { id: 'roofer', label: 'Roofer', emoji: '🏠' },
  { id: 'framer', label: 'Framer / carpenter', emoji: '🪚' },
  { id: 'concrete', label: 'Concrete / paving', emoji: '🧱' },
  { id: 'laborer', label: 'General laborer', emoji: '⛏️' },
  { id: 'landscaper', label: 'Landscaper', emoji: '🌿' },
  { id: 'solar', label: 'Solar installer', emoji: '☀️' },
  { id: 'electrician', label: 'Electrician', emoji: '⚡' },
  { id: 'handyman', label: 'Independent contractor / handyman', emoji: '🧰' },
];

export const HOUSING = [
  { id: 'mobile', label: 'Mobile home / trailer' },
  { id: 'rv', label: 'RV or vehicle' },
  { id: 'apartment', label: 'Apartment' },
  { id: 'house', label: 'House' },
  { id: 'shared', label: 'Shared room' },
];

export const DOGS = [
  { dog: 'Biscuit', handler: 'Ana' },
  { dog: 'Maple', handler: 'Luis' },
  { dog: 'Juno', handler: 'Priya' },
  { dog: 'Tank', handler: 'Marcus' },
  { dog: 'Rosie', handler: 'Elena' },
  { dog: 'Bear', handler: 'Tom' },
  { dog: 'Pepper', handler: 'Grace' },
  { dog: 'Chico', handler: 'Rafael' },
];

export const tradeLabel = (id) => TRADES.find((t) => t.id === id)?.label ?? id;
export const housingLabel = (id) => HOUSING.find((h) => h.id === id)?.label ?? id;
