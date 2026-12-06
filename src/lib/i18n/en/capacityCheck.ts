import type { Dictionary } from '../types'
import type { capacityCheck as source } from '../vi/capacityCheck'

export const capacityCheck = {
  title: 'Capacity',
  description: 'Trip cargo against vehicle {vehicle}, from the current trip data.',
  descriptionNoVehicle: 'Trip cargo against the trip vehicle, from the current trip data.',
  rows: {
    cargo: { one: 'All cargo · {count} package', other: 'All cargo · {count} packages' },
    mustLoad: { one: 'Must load · {count} package', other: 'Must load · {count} packages' },
    nonStackable: { one: 'Not stackable · {count} package', other: 'Not stackable · {count} packages' },
  },
  volume: 'Volume',
  weight: 'Weight',
  floor: 'Floor area',
  volumeValue: '{cargo} / {vehicle} m³',
  weightValue: '{cargo} / {vehicle}',
  floorValue: '{cargo} / {vehicle} m²',
  mustLoadFloor: 'Of which must load: {area} m²',
  over: 'Over',
  issues: {
    MUST_LOAD_VOLUME_EXCEEDS: 'Must-load cargo takes {cargo} m³, more than the cargo space ({vehicle} m³).',
    MUST_LOAD_WEIGHT_EXCEEDS: 'Must-load cargo weighs {cargo}, more than the vehicle payload ({vehicle}).',
    MUST_LOAD_FLOOR_EXCEEDS: 'Must-load packages that cannot be stacked need {cargo} m² of floor; the cargo floor has {vehicle} m².',
    CARGO_VOLUME_EXCEEDS: 'All cargo takes {cargo} m³, more than the cargo space ({vehicle} m³).',
    CARGO_WEIGHT_EXCEEDS: 'All cargo weighs {cargo}, more than the vehicle payload ({vehicle}).',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Packages that cannot be stacked need {cargo} m² of floor; the cargo floor has {vehicle} m².',
  },
  issuesPlain: {
    MUST_LOAD_VOLUME_EXCEEDS: 'Must-load cargo is larger than the cargo space.',
    MUST_LOAD_WEIGHT_EXCEEDS: 'Must-load cargo is heavier than the vehicle payload.',
    MUST_LOAD_FLOOR_EXCEEDS: 'Must-load packages that cannot be stacked need more floor than the cargo floor.',
    CARGO_VOLUME_EXCEEDS: 'All cargo is larger than the cargo space.',
    CARGO_WEIGHT_EXCEEDS: 'All cargo is heavier than the vehicle payload.',
    NON_STACKABLE_FLOOR_EXCEEDS: 'Packages that cannot be stacked need more floor than the cargo floor.',
  },
  blocked: 'Cannot run yet: the must-load cargo exceeds what the vehicle can carry.',
  fixHeading: 'How to fix',
  fixes: {
    split: 'Split the cargo across several trips, or switch to a larger vehicle.',
    mustLoad: 'Turn off "Must load" on packages that do not have to go on this trip.',
    stack: 'Turn on "Stackable", or enter the real σ for packages that can take a load on top.',
  },
  warning: 'The cargo exceeds what the vehicle can carry: you can still run, but the result will be a partial plan — some packages stay behind.',
  rejection: {
    title: 'Not run: the must-load cargo exceeds what vehicle {vehicle} can carry. No run was created and no credits were used.',
    titleNoVehicle: 'Not run: the must-load cargo exceeds what the vehicle can carry. No run was created and no credits were used.',
  },
  noSolution: {
    heading: 'Possible reasons (from the current trip data):',
    generic: 'From the current trip data, the cargo does not exceed what the vehicle can carry. Try turning off "Must load" on packages that do not need it, or allow stacking.',
  },
} satisfies Dictionary<typeof source>
