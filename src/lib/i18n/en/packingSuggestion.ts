import type { Dictionary } from '../types'
import type { packingSuggestion as source } from '../vi/packingSuggestion'

export const packingSuggestion = {
  title: 'Suggested packing rules',
  description: 'Pick "Packaging" under Basic information and the contents here, then select "Fill suggestions". The fields below are filled with estimates from fixed rules — check and edit them; nothing is saved until you select Save.',
  packaging: 'Packaging',
  contents: 'Contents',
  fill: 'Fill suggestions',
  needInputs: 'Choose the packaging and enter the package length, width and height before filling suggestions.',
  filled: 'Suggestions filled. The figures are estimates — check them before saving.',
  packagings: {
    CARTON_3PLY: '3-ply carton',
    CARTON_5PLY: '5-ply carton',
    WOOD_CRATE: 'Wooden crate',
    PALLET: 'Pallet',
    FOAM_BOX: 'Foam box',
    SOFT_BAG: 'Soft bag / sack',
  },
  contentKinds: {
    STANDARD: 'Ordinary goods',
    FRAGILE: 'Fragile goods',
    LIQUID: 'Liquid',
    HEAVY: 'Heavy goods / machinery',
  },
  reasons: {
    UPRIGHT: '{contents} → upright only (orientations 0 and 2), keep upright',
    ANY_ORIENTATION: '{contents} → may turn to all 6 orientations',
    FRAGILE: 'Fragile goods → nothing goes on top',
    NOT_FRAGILE: '{contents} → not fragile goods',
    TOP_LOAD: '{packaging} {dimensions} → about {load} can go on top (estimate)',
    TOP_LOAD_CARTON: '{packaging} {dimensions} → about {load} can go on top: McKee formula, ECT {ect} N/m, {thickness} mm board, safety factor {safety} (estimate)',
    TOP_LOAD_FRAGILE: 'Fragile goods → 0 kg, nothing goes on top',
    TOP_LOAD_NONE: '{packaging} cannot carry goods → 0 kg, nothing goes on top',
  },
  fleet: {
    tooHeavy: 'The package weighs {weight}, more than any vehicle in the fleet can carry. Highest payload: {vehicle} ({payload}).',
    tooLarge: 'No allowed orientation of the {size} package fits the cargo space of any vehicle in the fleet. Largest cargo space: {vehicle} ({space}).',
  },
  warnings: {
    UPRIGHT_LYING: '"Keep upright" is on but Allowed orientation still lists a lying orientation (other than 0 and 2).',
    FRAGILE_TOP_LOAD: '"Fragile goods" is on, so nothing goes on top even though "Maximum load on top" is above 0.',
  },
} satisfies Dictionary<typeof source>
