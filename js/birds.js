/**
 * birds.js — Bird species available for the migration flock.
 */
(function (global) {
  'use strict';

  const SPECIES = [
    {
      id: 'arctic-tern',
      name: 'Arctic Tern',
      scientificName: 'Sterna paradisaea',
      family: 'Long-distance voyager',
      description: 'A swift, streamlined seabird built for long open-water journeys.',
      body: '#f1ead8',
      wing: '#39424a',
      feather: '#d8d1c3',
      accent: '#a34238',
      beak: '#c84338',
      eye: '#1e2529'
    },
    {
      id: 'flamingo',
      name: 'Flamingo',
      scientificName: 'Phoenicopterus roseus',
      family: 'Wetland wanderer',
      description: 'A graceful pink wader with a curved bill and trailing legs.',
      body: '#ef9d91',
      wing: '#e88178',
      feather: '#f5b5a4',
      accent: '#ffd0bd',
      beak: '#f0d7b4',
      eye: '#332a28'
    },
    {
      id: 'blue-jay',
      name: 'Blue Jay',
      scientificName: 'Cyanocitta cristata',
      family: 'Woodland navigator',
      description: 'A crested forest bird with blue, black, and white barred feathers.',
      body: '#438bb8',
      wing: '#28648f',
      feather: '#9dc8dc',
      accent: '#202e38',
      beak: '#343a3a',
      eye: '#18242a'
    },
    {
      id: 'golden-eagle',
      name: 'Golden Eagle',
      scientificName: 'Aquila chrysaetos',
      family: 'Mountain glider',
      description: 'A powerful raptor with broad wings and warm golden nape feathers.',
      body: '#65472f',
      wing: '#3c332c',
      feather: '#c08b4d',
      accent: '#e4b85e',
      beak: '#e0b54c',
      eye: '#d5a82f'
    },
    {
      id: 'snowy-owl',
      name: 'Snowy Owl',
      scientificName: 'Bubo scandiacus',
      family: 'Northern sentinel',
      description: 'A round, pale owl patterned with charcoal flecks and golden eyes.',
      body: '#eee9dc',
      wing: '#c7c7bd',
      feather: '#7d8584',
      accent: '#d2ad54',
      beak: '#75644a',
      eye: '#d3a82c'
    },
    {
      id: 'white-stork',
      name: 'White Stork',
      scientificName: 'Ciconia ciconia',
      family: 'Open-country traveler',
      description: 'A high-soaring wader with white plumage, black flight feathers, and long legs.',
      body: '#f1eee5',
      wing: '#242e31',
      feather: '#d2cfc5',
      accent: '#b8413d',
      beak: '#c9473d',
      eye: '#242626'
    }
  ];

  function getSpecies(id) {
    return SPECIES.find(species => species.id === id) || SPECIES[0];
  }

  global.BirdCatalog = { SPECIES, getSpecies };
})(window);
