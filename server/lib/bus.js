// In-process pub/sub so SSE streams wake up when runs, jobs or assets change.
import { EventEmitter } from 'node:events';
export const bus = new EventEmitter();
bus.setMaxListeners(1000);
