import type { Dictionary } from '../types'
import type { serverRun as source } from '../vi/serverRun'

export const serverRun = {
  time: {
    ms: '{ms} ms',
    seconds: '{seconds} s',
  },
  clock: {
    label: 'Time running',
    limit: 'Limit {limit}',
    finishing: 'Time limit reached — the optimizer is finishing up…',
  },
  steps: {
    label: 'Steps of this run',
    queue: { label: 'Waiting for a turn', note: 'The run is waiting for the optimizer to pick it up.' },
    compute: { label: 'Computing the plans', note: 'The optimizer is packing the trip cargo into the vehicle.' },
    build: { label: 'Trying first layouts', note: 'Placing packages into the cargo space in several different ways.' },
    improve: { label: 'Looking for better layouts', note: 'Searching for layouts that carry more and use less space than the ones found so far.' },
    select: { label: 'Picking the plans', note: 'Picking the most compact, the grouped-by-stop and the most stable layouts among those found.' },
    save: { label: 'Checking and saving results', note: 'Re-checking the constraints of each plan, then saving.' },
  },
  algorithm: 'Algorithm running',
  live: {
    layouts: 'Layouts tried',
    placed: 'Most packages placed',
    placedValue: '{placed} / {total} packages',
    volume: 'Best volume fill',
  },
  inputs: {
    title: 'Inputs of this run',
    packages: 'Packages',
    stops: 'Stops',
    vehicle: 'Vehicle',
  },
  compare: {
    runComputation: 'Computation time of the run',
    placed: 'Packages placed',
    placedValue: '{placed} / {total}',
    placedRange: '{min}–{max} / {total}',
    thumbnail: 'Layout of plan {label}: {placed} / {total} packages in the cargo space, seen from the rear door',
  },
  rerun: {
    button: { one: 'Rerun optimization · {count} credit', other: 'Rerun optimization · {count} credits' },
    buttonFree: 'Rerun optimization',
    confirmTitle: 'Rerun optimization?',
    confirmBody: 'The server recomputes the plans of this trip with a new random seed, to look for layouts different from last time. The run you are viewing is kept and can still be opened.',
    confirmSame: 'For a trip with few or easy packages, the result may be identical to last time.',
    cost: { one: 'This rerun uses {count} credit · {left} left', other: 'This rerun uses {count} credits · {left} left' },
    confirm: 'Rerun',
    cancel: 'Cancel',
    busy: 'This trip has an optimization run that has not finished — wait for it before rerunning.',
    tag: 'Rerun with a new seed',
  },
} satisfies Dictionary<typeof source>
