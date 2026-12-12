export const HAZARD_CATEGORIES = [
  'Access/Egress',
  'Building structure',
  'Confined Space',
  'DCS/ESD/Instruments',
  'Electrical/Earthing',
  'Environmental Impact',
  'Fall of person',
  'Falling objects',
  'Flagging/Barricades',
  'Floor Openings/Railings',
  'High noise / Poor lighting',
  'High pressure/temperature',
  'Hot surface',
  'Housekeeping',
  'Hygiene/Health',
  'Liftings/Lifting devices',
  'Machines/Tools/Equipment/Hoses',
  'Material Handling/Equipment',
  'Office item',
  'Personal Protective Equipment',
  'Pipes and Fittings',
  'Plant Structures/Corrosion',
  'Process leaks/Exposure',
  'PTW violation',
  'Safety Behavior',
  'Safety Equipments and Signages',
  'Scaffoldings/Ladders',
  'Security Violation',
  'Slips/Trips/Falls',
  'Sloping/Shoring',
  'Smoke/Fire',
  'Storage of materials',
  'Supporting Documents',
  'Traffic and Road Safety',
  'Trainings',
] as const;

export const ENVIRONMENTAL_CATEGORIES: Readonly<
  Record<string, readonly string[]>
> = {
  'Air Emissions': [
    'Excessive Noise Emissions',
    'Excessive Smoke Emissions',
    'Excessive Dust Emissions',
    'Poor Indoor Air Quality',
    'Excessive Vibration',
    'Odor/Nuisance Emissions',
  ],
  'Soil & Water': [
    'Soil Contamination',
    'Groundwater Contamination',
    'Surface Water Contamination',
    'Spill / Leakage',
    'Uncontrolled Stormwater Runoff',
  ],
  'Waste & Chemical Management': [
    'Improper Waste Segregation',
    'Improper Disposal of Waste',
    'Improper Storage of Chemicals',
    'Hazardous Waste Management Deficiency',
    'Damaged Secondary Containment',
    'Missing Secondary Containment',
  ],
  Compliance: [
    'Permit Violation',
    'Work Without a Permit',
    'Environmental Monitoring Non-Compliance',
    'Environmental Permit Expiry',
  ],
  'Biodiversity & Vegetation': [
    'Trees and Shrubs Disturbance',
    'Wildlife Disturbance',
    'Damage to Vegetation',
  ],
  Other: ['Near Miss', 'Poor Housekeeping', 'Other Environmental Findings'],
};

export const FINDING_TYPES = [
  'Unsafe Condition',
  'Unsafe Act',
  'Near Miss',
  'Positive Behavior',
  'Env. Release',
  'Motor Vehicle Incidents',
  'Property Damage',
  'Fires',
  'First Aid',
  'Medical Treatment',
  'Restricted Work',
  'Lost Time',
  'Fatality',
] as const;

export const CONSEQUENCES = ['Minor', 'Moderate', 'Serious', 'N/A'] as const;
export const PROJECT_PHASES = ['Construction', 'Commissioning'] as const;
export const PROJECT = {
  id: '076748b4-37f8-4296-8bc4-4024baf4f235',
  name: 'QatarEnergy Urea Project — Execution Phase',
  location: 'Qatar',
} as const;

export const PROJECT_AREAS = [
  {
    id: '1a791eaf-b423-4466-b39a-3057bf941716',
    name: 'QatarEnergy Urea Site',
    projectId: PROJECT.id,
  },
  {
    id: '0e88bbcf-3b40-4314-9e74-fbd0dbab2f17',
    name: 'MIC Area',
    projectId: PROJECT.id,
  },
  {
    id: 'ce500dc9-440b-4f0b-a1d5-c6704fc23373',
    name: 'QAFCO 1',
    projectId: PROJECT.id,
  },
  {
    id: '8cb41d7f-6f1a-4229-bd5a-49876c2781df',
    name: 'QAFCO 2',
    projectId: PROJECT.id,
  },
  {
    id: '619bb2eb-06a5-4d04-a9d7-e1a16f412ed1',
    name: 'QAFCO 3',
    projectId: PROJECT.id,
  },
  {
    id: '82a65e50-5c88-4147-8442-d5b819f2734c',
    name: 'QAFCO 4',
    projectId: PROJECT.id,
  },
  {
    id: '286e57ec-8bed-40a8-b769-3e03b3148ff3',
    name: 'QAFCO 5',
    projectId: PROJECT.id,
  },
  {
    id: 'b41814d8-94d8-4753-ab4e-4e6deefbae90',
    name: 'QAFCO 6',
    projectId: PROJECT.id,
  },
  {
    id: 'b29760a8-a323-40ee-8ade-fed3f2212581',
    name: 'QAFCO 7',
    projectId: PROJECT.id,
  },
] as const;

export const DOCUMENT_CONTROL = {
  code: 'HSE-FR',
  revisionNumber: '00',
  revisionDate: '2026-09-08',
  preparedBy: 'Sr. HSE Engineer–Site',
  verifiedBy: 'HSE Manager',
  approvedBy: 'Project Director',
} as const;
