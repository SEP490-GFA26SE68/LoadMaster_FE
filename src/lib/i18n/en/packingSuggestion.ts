import type { Dictionary } from '../types'
import type { packingSuggestion as source } from '../vi/packingSuggestion'

export const packingSuggestion = {
  title: 'Suggested packing rules',
  description: 'Pick the packaging and the contents, then select "Fill suggestions". The fields below are filled with estimates from fixed rules — check and edit them; nothing is saved until you select Save.',
  packaging: 'Packaging',
  contents: 'Contents',
  fill: 'Fill suggestions',
  needInputs: 'Enter the package length, width, height and weight before filling suggestions.',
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
    FRAGILITY: '{contents} → level {level}',
    STACKABLE: '{packaging} can carry goods on top',
    NOT_STACKABLE: '{packaging} cannot carry goods on top',
    SIGMA_MCKEE: '{packaging}: McKee formula, ECT {ect} N/m, {thickness} mm board, safety factor {safety} (estimate)',
    SIGMA_MCKEE_FRAGILE: '{packaging}: McKee formula, ECT {ect} N/m, {thickness} mm board, safety factor {safety}, halved for fragile goods (estimate)',
    SIGMA_FIXED: 'Estimate for {packaging}',
    SIGMA_NONE: '{packaging} has no top load capacity — left empty',
    TOP_LOAD: '{packaging} {dimensions} → about {load} can rest on top (estimate)',
    TOP_LOAD_FRAGILE: '{packaging} {dimensions} → about {load} can rest on top, halved for fragile goods (estimate)',
    TOP_LOAD_NONE: '{packaging} is not stacked → 0 kg',
    LAYERS: '{load} on top ÷ {weight} per package, plus the bottom one → {layers} layers',
    LAYERS_NONE: 'Not stacked → 1 layer',
    SUPPORT_DEFAULT: 'App-wide default: at least {ratio} of the base is supported',
  },
  fleet: {
    tooHeavy: 'The package weighs {weight}, more than any vehicle in the fleet can carry. Highest payload: {vehicle} ({payload}).',
    tooLarge: 'No allowed orientation of the {size} package fits the cargo space of any vehicle in the fleet. Largest cargo space: {vehicle} ({space}).',
  },
  warnings: {
    UPRIGHT_LYING: '"Keep upright" is on but Allowed orientation still lists a lying orientation (other than 0 and 2).',
    TOP_LOAD_NOT_STACKABLE: 'Stacking is off but "Maximum top load" is above 0.',
    LAYERS_NOT_STACKABLE: 'Stacking is off but "Maximum stacking layers" is above 1.',
    ZERO_TOP_LOAD: 'A σ or top load of 0 means this package cannot take any load on top, even though stacking is allowed. Leave it empty if you do not know the real figure.',
  },
} satisfies Dictionary<typeof source>
