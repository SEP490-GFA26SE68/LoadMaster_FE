import type { Dictionary } from '../types'
import type { optimizationMethod as source } from '../vi/optimizationMethod'

export const optimizationMethod = {
  title: 'How the system works it out',
  groups: { steps: 'The three steps of a run', rules: 'Mandatory rules', assumptions: 'Assumptions' },
  steps: {
    build: {
      label: '1. Quickly build many layouts',
      text: 'The system packs the whole trip in several orders and with several placement methods to get a first set of layouts.',
    },
    improve: {
      label: '2. Look for something better',
      basic: 'The Basic plan does not have this step: the result comes straight from the layouts just built.',
      search: 'Within the calculation time of the plan, the system keeps changing the layouts and holds on to the better ones.',
      any: 'On plans that include search, the system keeps changing the layouts within the calculation time of the plan and holds on to the better ones. The Basic plan does not have this step.',
    },
    select: {
      label: '3. Check again, then choose',
      basic: 'The layout is checked again against every mandatory rule before it is saved. The Basic plan returns one load plan.',
      search: 'Each layout is checked again against every mandatory rule, then the system chooses up to three different load plans. If no layout fits every package, there is only the single best one.',
      any: 'Each layout is checked again against every mandatory rule before it is saved. A run returns up to three load plans, depending on the subscription and the cargo.',
    },
  },
  rules: {
    inside: { label: 'Inside the cargo area', text: 'A package lies fully inside the cargo area and does not cut into declared obstacles.' },
    overlap: { label: 'No overlap', text: 'Two packages cannot take up the same space.' },
    rotation: { label: 'Orientation', text: 'Packages only turn to the orientations they allow; a package that must stay upright is never tipped over.' },
    payload: { label: 'Vehicle payload', text: 'The total cargo weight does not exceed the payload of the vehicle.' },
    support: { label: 'Base support', text: 'At least {percent}% of the base of a package must be supported, unless the package declares another level.' },
    balance: { label: 'Standing firmly', text: 'The centre of the base lies inside the supported area, so a package does not fall over on its own while the vehicle stands still.' },
    topLoad: { label: 'Load on top', text: 'The weight on top does not exceed what the package is declared to bear; a package with no declared limit is not limited. Nothing goes on top of fragile cargo.' },
    door: { label: 'Fits through the door', text: 'A package must fit through the rear door of the vehicle.' },
    unload: { label: 'Can be unloaded in delivery order', text: 'The system tries unloading the whole plan: at each stop, its cargo comes out without moving cargo for later stops.' },
  },
  assumptions: {
    shape: {
      label: 'Package shape',
      text: 'Packages are rigid rectangular boxes with edges parallel to the cargo area; they only turn between six right-angle orientations, among those the package allows.',
    },
    weight: {
      label: 'Package measurements',
      text: 'Declared size and weight are correct; weight is spread evenly, so the centre of gravity of a package is in the middle of the box.',
    },
    stacking: {
      label: 'Stacked cargo',
      text: 'Cargo does not deform. Load from above passes straight down through the contact faces, shared in proportion to their area.',
    },
    vehicle: {
      label: 'Cargo area',
      text: 'The cargo area is a box. The rear door is centred on its width, with the bottom edge at floor level. Obstacles inside are boxes declared by users.',
    },
    unloading: {
      label: 'When unloading',
      text: 'Packages can only move sideways, be lifted and be pulled straight to the door; they are not lowered or turned. Handlers and forklifts are not considered.',
    },
    motion: {
      label: 'While driving',
      text: 'The mandatory rules only consider balance while the vehicle stands still. Braking ({braking} g) and cornering ({cornering} g) forces, from the EN 12195-1 standard, are only used to warn about packages that may tip or slide; they do not block a plan. All packages share one assumed friction coefficient of {friction}. Bumps are not considered.',
    },
    order: {
      label: 'Delivery order',
      text: 'The order of delivery stops is settled beforehand and stays fixed during the run.',
    },
    oneVehicle: {
      label: 'One trip, one vehicle',
      text: 'The cargo of a trip is only loaded on the one vehicle of that trip, never split across vehicles.',
    },
    axle: {
      label: 'Centre of gravity and axle load',
      text: 'These are estimates for reference. Axle load is only available when the vehicle has complete axle data.',
    },
  },
} satisfies Dictionary<typeof source>
