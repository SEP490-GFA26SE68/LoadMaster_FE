import type { Dictionary } from '../types'
import type { physicalData as source } from '../vi/physicalData'

export const physicalData = {
  vehicle: {
    floorLoad: 'Floor load capacity',
    floorLoadHint: 'The most weight each m² of the cargo floor can carry. Leave it empty to skip the floor load check.',
    cogY: 'Maximum lateral centre of gravity offset',
    cogYHint: 'As a % of the cargo width. Leave it empty to use the longitudinal limit.',
  },
  errors: {
    nonNegative: 'Enter a number of 0 or more.',
    positive: 'Enter a number above 0.',
    decimalScale: 'Use at most two decimal places.',
    cannotClear: 'The server cannot clear a saved value yet: enter a new value, or keep the old one.',
  },
  warnings: {
    title: 'Missing package data',
    PACKAGE_TYPE_MISSING: {
      one: '{count} package has no package type, so it is not rotated when loading.',
      other: '{count} packages have no package type, so they are not rotated when loading.',
    },
    codes: 'Packages: {codes}',
    more: {
      one: '{count} more package',
      other: '{count} more packages',
    },
    openPackages: 'Open Package pool',
    openPackageTypes: 'Open Package types',
  },
} satisfies Dictionary<typeof source>
