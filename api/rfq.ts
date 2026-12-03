import { handleRfqRequest } from '../server/rfq'

export default function handler(request: Request) {
  return handleRfqRequest(request)
}
