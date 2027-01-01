import type { Dictionary } from '../types'
import type { landingHow as source } from '../vi/landingHow'

/**
 * "How is this worked out?" on the figures of the public pages (button `components/HowComputed`, its label in `common.howComputed`): the opening 3D stage, "Try it with your
 * cargo" (plan cards, the Axle load tab) and the `/phuong-an-mau` page. Each sentence states the formula in plain words; the parameters
 * are the figures of the run itself. No algorithm names; public pages say "simulated optimizer".
 */
export const landingHow = {
  source: 'Every figure is worked out by LoadMaster’s simulated optimizer in your browser, from this very run.',
  packed: {
    label: 'Packages placed',
    text: 'Count of packages that have a place in the body: {placed} of the {total} packages in the run.',
  },
  volume: {
    label: 'Volume fill',
    text: 'Total volume of the {placed} loaded packages ({used}) ÷ volume of the truck body ({total}) = {value}.',
  },
  payload: {
    label: 'Payload used',
    text: 'Total weight of the {placed} loaded packages ({used}) ÷ truck payload ({max}) = {value}.',
  },
  usedLength: {
    label: 'Length used',
    text: 'From the front wall to the back of the farthest package ({used}) ÷ length of the truck body ({body}) = {value}. Shorter means a tighter load and more room left at the rear door.',
  },
  stopOverlap: {
    label: 'Overlap between stops',
    text: 'Measure the stretch of the body each stop’s cargo takes up, from the front wall: {spans}. Add up the parts two consecutive stops share = {value}.',
    span: 'stop {number} from {start} to {end}',
  },
  weightHeight: {
    label: 'Heavy cargo placed high',
    text: 'Weight × height of the base for each package, summed over the {placed} loaded packages = {value}. A small figure means the heavy cargo sits low.',
  },
  axle: {
    shareLabel: 'Cargo shared between the two axles',
    share: 'The rear axle takes {mass} × distance from the centre of gravity to the front axle ({arm}) ÷ distance between the axles ({wheelbase}) = {rear}. The rest, {front}, goes to the front axle.',
    shareLift: 'The rear axle takes {mass} × distance from the centre of gravity to the front axle ({arm}) ÷ distance between the axles ({wheelbase}) = {rear}. The centre of gravity sits behind the rear axle, so the cargo lifts {front} off the front axle.',
    frontLabel: 'Front axle load',
    rearLabel: 'Rear axle load',
    load: 'Load of the empty truck {empty} + cargo share {cargo} = {value}; the axle limit is {limit}.',
  },
} as const satisfies Dictionary<typeof source>
