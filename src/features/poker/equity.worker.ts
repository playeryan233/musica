import { calculateEquity } from './calculate';
import type { EquityMessage, EquityRequest } from './equity';

function send(message: EquityMessage) {
  self.postMessage(message);
}

self.onmessage = ({ data }: MessageEvent<EquityRequest>) => {
  try {
    const result = calculateEquity(data, send);
    send({ type: 'result', result });
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : '计算失败，请重试' });
  }
};
