import {describe, expect, it} from 'vitest';
import {applyEvent, emptyState, isStale, replay} from './reducer';
import type {OfficeEvent} from './types';
import data from '../../scenarios/team-day.json';
const events = data.events as OfficeEvent[];
describe('project event projection', () => {
  it('keeps completion separate from validation', () => {
    const s = replay(events, 46);
    expect(s.tasks['t3'].status).toBe('completed');
    expect(s.artifacts['a2'].validation).toBe('not_checked');
  });
  it('ignores duplicate delivery and rejects gaps', () => {
    const s = applyEvent(emptyState(), events[0]);
    expect(applyEvent(s, events[0])).toBe(s);
    expect(() => applyEvent(s, events[2])).toThrow('Event gap');
  });
  it('resets validation for a new artifact revision', () => {
    expect(replay(events, 76).artifacts['a1'].validation).toBe('passed');
    expect(replay(events, 86).artifacts['a1'].validation).toBe('not_checked');
  });
  it('does not attach an old validation to a new revision', () => {
    const s = replay(events, 86);
    const event: OfficeEvent = {schemaVersion: 1, projectId: 'p1', id: 'late', seq: s.cursor + 1, at: 87, type: 'validation.finished', artifactId: 'a1', revision: 1, result: 'passed'};
    expect(applyEvent(s, event).artifacts['a1'].validation).toBe('not_checked');
  });
  it('rewinds deterministically and does not turn stale work into failure', () => {
    const s = replay(events, 60);
    expect(replay(events, 60)).toEqual(s);
    expect(isStale(s.agents['dev'].lastSeen, 60)).toBe(true);
    expect(s.agents['dev'].status).toBe('running');
    expect(replay(events, 10).artifacts).toEqual({});
  });
});
