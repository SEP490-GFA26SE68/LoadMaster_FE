import { answerFacts, type FactsRequest, type FactsResponse } from './drive-facts-protocol'

/** Phạm vi global của dedicated worker mà file này dùng (tsconfig app dùng lib DOM, không có lib WebWorker). */
type WorkerScope = {
  onmessage: ((event: MessageEvent<FactsRequest>) => void) | null
  postMessage(message: FactsResponse): void
}

const scope = self as unknown as WorkerScope

scope.onmessage = ({ data }) => answerFacts(data, (response) => scope.postMessage(response))
