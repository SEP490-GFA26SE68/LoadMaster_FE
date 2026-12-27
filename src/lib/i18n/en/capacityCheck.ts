import type { Dictionary } from '../types'
import type { capacityCheck as source } from '../vi/capacityCheck'

export const capacityCheck = {
  title: 'Capacity',
  description: 'Trip cargo against vehicle {vehicle}, from the current trip data.',
  descriptionNoVehicle: 'Trip cargo against the trip vehicle, from the current trip data.',
  rows: {
    cargo: { one: 'All cargo · {count} package', other: 'All cargo · {count} packages' },
    nonStackable: { one: 'Not stackable · {count} package', other: 'Not stackable · {count} packages' },
  },
  volume: 'Volume',
  weight: 'Weight',
  floor: 'Floor area',
  volumeValue: '{cargo} / {vehicle} m³',
  weightValue: '{cargo} / {vehicle}',
  floorValue: '{cargo} / {vehicle} m²',
  over: 'Over',
  issues: {
    CARGO_VOLUME_EXCEEDS: 'All cargo takes {cargo} m³, more than the cargo space ({vehicle} m³).',
    CARGO_WEIGHT_EXCEEDS: 'All cargo weighs {cargo}, more than the vehicle payload ({vehicle}).',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Packages that cannot be stacked need {cargo} m² of floor; the cargo floor has {vehicle} m².',
  },
  issuesPlain: {
    CARGO_VOLUME_EXCEEDS: 'All cargo is larger than the cargo space.',
    CARGO_WEIGHT_EXCEEDS: 'All cargo is heavier than the vehicle payload.',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Packages that cannot be stacked need more floor than the cargo floor.',
  },
  fixHeading: 'How to fix',
  fixes: {
    split: 'Split the cargo across several trips, or switch to a larger vehicle.',
    stack: 'Leave "Maximum load on top" empty on packages that can take cargo on top.',
  },
  warning: 'The cargo exceeds what the vehicle can carry: you can still run, but the plan will leave packages out and cannot be approved.',
  rejection: {
    title: 'Not run: the cargo exceeds what vehicle {vehicle} can carry. No run was created and no credits were used.',
    titleNoVehicle: 'Not run: the cargo exceeds what the vehicle can carry. No run was created and no credits were used.',
  },
  noSolution: {
    heading: 'Possible reasons (from the current trip data):',
    generic: 'From the current trip data, the cargo does not exceed what the vehicle can carry. Check the package sizes, orientations and maximum load on top.',
  },
} satisfies Dictionary<typeof source>
