export const HAZARD_CATEGORIES = [
  { name: 'Access/Egress', slug: 'access-egress' },
  { name: 'Building structure', slug: 'building-structure' },
  { name: 'Confined Space', slug: 'confined-space' },
  { name: 'DCS/ESD/Instruments', slug: 'dcs-esd-instruments' },
  { name: 'Electrical/Earthing', slug: 'electrical-earthing' },
  { name: 'Environmental Impact', slug: 'environmental-impact' },
  { name: 'Fall of person', slug: 'fall-of-person' },
  { name: 'Falling objects', slug: 'falling-objects' },
  { name: 'Flagging/Barricades', slug: 'flagging-barricades' },
  { name: 'Floor Openings/Railings', slug: 'floor-openings-railings' },
  { name: 'High noise / Poor lighting', slug: 'high-noise-poor-lighting' },
  { name: 'High pressure/temperature', slug: 'high-pressure-temperature' },
  { name: 'Hot surface', slug: 'hot-surface' },
  { name: 'Housekeeping', slug: 'housekeeping' },
  { name: 'Hygiene/Health', slug: 'hygiene-health' },
  { name: 'Liftings/Lifting devices', slug: 'liftings-lifting-devices' },
  {
    name: 'Machines/Tools/Equipment/Hoses',
    slug: 'machines-tools-equipment-hoses',
  },
  {
    name: 'Material Handling/Equipment',
    slug: 'material-handling-equipment',
  },
  { name: 'Office item', slug: 'office-item' },
  {
    name: 'Personal Protective Equipment',
    slug: 'personal-protective-equipment',
  },
  { name: 'Pipes and Fittings', slug: 'pipes-and-fittings' },
  { name: 'Plant Structures/Corrosion', slug: 'plant-structures-corrosion' },
  { name: 'Process leaks/Exposure', slug: 'process-leaks-exposure' },
  { name: 'PTW violation', slug: 'ptw-violation' },
  { name: 'Safety Behavior', slug: 'safety-behavior' },
  {
    name: 'Safety Equipments and Signages',
    slug: 'safety-equipments-and-signages',
  },
  { name: 'Scaffoldings/Ladders', slug: 'scaffoldings-ladders' },
  { name: 'Security Violation', slug: 'security-violation' },
  { name: 'Slips/Trips/Falls', slug: 'slips-trips-falls' },
  { name: 'Sloping/Shoring', slug: 'sloping-shoring' },
  { name: 'Smoke/Fire', slug: 'smoke-fire' },
  { name: 'Storage of materials', slug: 'storage-of-materials' },
  { name: 'Supporting Documents', slug: 'supporting-documents' },
  { name: 'Traffic and Road Safety', slug: 'traffic-and-road-safety' },
  { name: 'Trainings', slug: 'trainings' },
] as const;

export const ENVIRONMENTAL_CATEGORIES = [
  {
    name: 'Air Emissions',
    slug: 'air-emissions',
    subcategories: [
      { name: 'Excessive Noise Emissions', slug: 'excessive-noise-emissions' },
      { name: 'Excessive Smoke Emissions', slug: 'excessive-smoke-emissions' },
      { name: 'Excessive Dust Emissions', slug: 'excessive-dust-emissions' },
      { name: 'Poor Indoor Air Quality', slug: 'poor-indoor-air-quality' },
      { name: 'Excessive Vibration', slug: 'excessive-vibration' },
      { name: 'Odor/Nuisance Emissions', slug: 'odor-nuisance-emissions' },
    ],
  },
  {
    name: 'Soil & Water',
    slug: 'soil-water',
    subcategories: [
      { name: 'Soil Contamination', slug: 'soil-contamination' },
      { name: 'Groundwater Contamination', slug: 'groundwater-contamination' },
      {
        name: 'Surface Water Contamination',
        slug: 'surface-water-contamination',
      },
      { name: 'Spill / Leakage', slug: 'spill-leakage' },
      {
        name: 'Uncontrolled Stormwater Runoff',
        slug: 'uncontrolled-stormwater-runoff',
      },
    ],
  },
  {
    name: 'Waste & Chemical Management',
    slug: 'waste-chemical-management',
    subcategories: [
      {
        name: 'Improper Waste Segregation',
        slug: 'improper-waste-segregation',
      },
      {
        name: 'Improper Disposal of Waste',
        slug: 'improper-disposal-of-waste',
      },
      {
        name: 'Improper Storage of Chemicals',
        slug: 'improper-storage-of-chemicals',
      },
      {
        name: 'Hazardous Waste Management Deficiency',
        slug: 'hazardous-waste-management-deficiency',
      },
      {
        name: 'Damaged Secondary Containment',
        slug: 'damaged-secondary-containment',
      },
      {
        name: 'Missing Secondary Containment',
        slug: 'missing-secondary-containment',
      },
    ],
  },
  {
    name: 'Compliance',
    slug: 'compliance',
    subcategories: [
      { name: 'Permit Violation', slug: 'permit-violation' },
      { name: 'Work Without a Permit', slug: 'work-without-a-permit' },
      {
        name: 'Environmental Monitoring Non-Compliance',
        slug: 'environmental-monitoring-non-compliance',
      },
      {
        name: 'Environmental Permit Expiry',
        slug: 'environmental-permit-expiry',
      },
    ],
  },
  {
    name: 'Biodiversity & Vegetation',
    slug: 'biodiversity-vegetation',
    subcategories: [
      {
        name: 'Trees and Shrubs Disturbance',
        slug: 'trees-and-shrubs-disturbance',
      },
      { name: 'Wildlife Disturbance', slug: 'wildlife-disturbance' },
      { name: 'Damage to Vegetation', slug: 'damage-to-vegetation' },
    ],
  },
  {
    name: 'Other',
    slug: 'other',
    subcategories: [
      { name: 'Near Miss', slug: 'near-miss' },
      { name: 'Poor Housekeeping', slug: 'poor-housekeeping' },
      {
        name: 'Other Environmental Findings',
        slug: 'other-environmental-findings',
      },
    ],
  },
] as const;
