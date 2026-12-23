import scenario from '../../../../scenarios/team-day.json';
import type {OfficeEvent, OfficeState} from '../../../../packages/domain/types';
import {replay} from '../../../../packages/domain/reducer';
export const demo = {...scenario, events: scenario.events as OfficeEvent[]};
export interface EventSourceAdapter {
  snapshot(projectId: string): Promise<OfficeState>;
  subscribe(projectId: string, after: number, onEvent: (event: OfficeEvent) => void): () => void;
}
// Future live adapter. The prototype currently uses deterministic local replay.
export class HttpEventSource implements EventSourceAdapter {
  constructor(private baseUrl = 'http://127.0.0.1:8000/api/v1') {}
  async snapshot(projectId: string): Promise<OfficeState> {
    const response = await fetch(`${this.baseUrl}/projects/${encodeURIComponent(projectId)}/snapshot`);
    if (!response.ok) throw new Error(`Snapshot failed: ${response.status}`);
    return response.json();
  }
  subscribe(projectId: string, after: number, onEvent: (event: OfficeEvent) => void) {
    const stream = new EventSource(`${this.baseUrl}/projects/${encodeURIComponent(projectId)}/stream?after=${after}`);
    stream.addEventListener('office', e => onEvent(JSON.parse((e as MessageEvent).data)));
    return () => stream.close();
  }
}
export const getDemoState = (at: number) => replay(demo.events, at);
