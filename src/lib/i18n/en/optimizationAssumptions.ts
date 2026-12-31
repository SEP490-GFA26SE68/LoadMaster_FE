import type { Dictionary } from '../types'
import type { optimizationAssumptions as source } from '../vi/optimizationAssumptions'

export const optimizationAssumptions = {
  title: 'Assumptions behind the calculation',
  items: {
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
