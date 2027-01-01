import type { Dictionary } from '../types'
import type { readiness as source } from '../vi/readiness'

export const readiness = {
  title: 'Check before optimizing',
  ready: 'Ready to optimize',
  notReady: 'Not ready to optimize',
  loading: 'Checking the trip',
  showAll: { one: 'Show all {count} checks', other: 'Show all {count} checks' },
  readyNote: 'The trip can be optimized. Whether every package fits is still decided by the optimization run.',
  blocked: { one: '{count} item blocks optimization. Fix it, then run the optimization.', other: '{count} items block optimization. Fix them, then run the optimization.' },
  status: { pass: 'Passed', warn: 'Warning', fail: 'Not passed' },
  fix: {
    editTrip: 'Edit trip',
    assignRequirement: 'Put a requirement on the trip',
    reviewPackages: 'Review invalid packages',
  },
  checks: {
    VEHICLE_ASSIGNED: { label: 'Vehicle', pass: 'Vehicle chosen', fail: 'No vehicle chosen, or the vehicle is in maintenance' },
    PACKAGES_PRESENT: { label: 'Packages', pass: '{count} packages', fail: 'No packages yet' },
    PACKAGES_VALID: { label: 'Package data', pass: 'Every package is valid', fail: '{invalid} package lines are not valid' },
    STOPS_VALID: {
      label: 'Stops',
      pass: '{stops} stops, every package on an existing stop',
      warn: '{empty} stops have no packages',
      fail: 'No stops yet, or {outside} package lines point to a stop that does not exist',
    },
    CARGO_SEGREGATED: {
      label: 'Handling class',
      pass: 'Every package is of one handling class',
      warn: '{packages} packages of another handling class, with a reason recorded',
      fail: '{packages} packages of another handling class, no reason recorded yet',
    },
    ROUTE_PLANNED: {
      label: 'Stop order',
      pass: 'Stop order confirmed ({stops} stops)',
      fail: 'Stop order not confirmed yet. Press "Confirm order" on the route diagram',
    },
    WEIGHT_WITHIN_PAYLOAD: { label: 'Weight', pass: '{total} / {payload}', fail: '{total} exceeds the payload of {payload}' },
    VOLUME_WITHIN_CARGO: { label: 'Volume', pass: '{total} / {cargo}', fail: '{total} exceeds the cargo volume of {cargo}' },
  },
} satisfies Dictionary<typeof source>
