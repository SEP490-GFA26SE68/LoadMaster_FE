import type { Dictionary } from '../types'
import type { deliveryProof as source } from '../vi/deliveryProof'

export const deliveryProof = {
  title: 'Proof of delivery',
  description: 'Photos and recipient signatures the driver captured at the stops.',
  count: { one: '{count} stop', other: '{count} stops' },
  recipient: 'Recipient: {name}',
  noRecipient: 'No recipient name',
  captured: 'Captured by {name} at {time} {date}',
  unknownDriver: 'the driver',
  photos: { one: '{count} photo', other: '{count} photos' },
  signature: 'Signature',
  view: 'View',
  viewLabel: 'View the proof of stop {number}',
  error: 'Could not read the proof of delivery.',
  retry: 'Reload',
  dialog: {
    title: 'Proof of delivery — stop {number}',
    photo: 'Photo {index} at stop {number}',
    signature: 'Recipient signature at stop {number}',
    loading: 'Loading the image',
    failed: 'Could not load this image.',
    close: 'Close',
  },
} satisfies Dictionary<typeof source>
