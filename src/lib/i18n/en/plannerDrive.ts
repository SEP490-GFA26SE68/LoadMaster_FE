import type { Dictionary } from '../types'
import type { plannerDrive as source } from '../vi/plannerDrive'

/** Chạy giả định của Planner (`features/viewer3d/drive`): thanh chạy, câu theo pha và câu cho trình đọc màn hình. */
export const plannerDrive = {
  start: 'Test drive',
  loadFailed: 'Could not open the test drive. Check your connection and try again.',
  region: 'Test drive',
  exit: 'Exit test drive',
  play: 'Resume',
  pause: 'Pause',
  again: 'Run again',
  previous: 'Previous stop',
  next: 'Next stop',
  follow: 'Follow truck',
  speed: 'Scene speed',
  preparing: 'Getting the truck ready…',
  phase: {
    depart: 'Leaving the depot',
    toStop: 'Heading to stop {number}, {name}',
    corner: 'If cornering hard',
    brake: 'If braking hard',
    unload: 'Unloading {done} of {total} packages',
    restore: 'Putting back {count} moved packages',
    done: 'All cargo delivered',
  },
  atRisk: '{count} of {total} packages may tip or slide',
  onBoard: '{count} of {total} packages on board',
  illustration: 'The scene runs faster than real time and legs are not to scale. The hard corner and the hard braking are stability tests, not real places on the road.',
  announce: {
    depart: 'Leaving the depot with {count} packages. Next stop: {number}, {name}.',
    arrive: 'At stop {number}, {name}. Unloading {count} packages.',
    left: '{count} packages left on board.',
    done: 'All cargo delivered at {count} stops.',
  },
} satisfies Dictionary<typeof source>
