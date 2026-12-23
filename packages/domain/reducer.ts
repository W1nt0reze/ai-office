import type {OfficeEvent, OfficeState} from './types';
export const emptyState = (): OfficeState => ({tasks: {}, agents: {}, artifacts: {}, attention: {}, cursor: 0});
// Input contract: ordered, contiguous project stream. A gap requires resnapshot.
export function applyEvent(state: OfficeState, event: OfficeEvent): OfficeState {
  if (event.seq <= state.cursor) return state;
  if (event.seq !== state.cursor + 1) throw new Error('Event gap: request a fresh snapshot');
  const s = structuredClone(state);
  s.cursor = event.seq;
  switch (event.type) {
    case 'handoff': {
      const task=s.tasks[event.taskId];
      if(task && s.agents[event.to]?.taskId===task.id) task.assignee=event.to;
      break;
    }
    case 'task.created': s.tasks[event.taskId] = {id: event.taskId, title: event.title, status: 'running',assignee:event.assignee}; break;
    case 'task.status': if (s.tasks[event.taskId]) s.tasks[event.taskId].status = event.status; break;
    case 'agent.activity': s.agents[event.agentId] = {id: event.agentId, name: event.name, taskId: event.taskId, activity: event.activity, status: event.status, lastSeen: event.at}; break;
    case 'heartbeat': if (s.agents[event.agentId]) s.agents[event.agentId].lastSeen = event.at; break;
    case 'attention.requested': s.attention[event.requestId] = {id: event.requestId, taskId: event.taskId, agentId: event.agentId, question: event.question, resolved: false}; break;
    case 'attention.resolved': if (s.attention[event.requestId]) s.attention[event.requestId].resolved = true; break;
    case 'artifact.created': {
      const old = s.artifacts[event.artifactId];
      if (!old || event.revision > old.revision) s.artifacts[event.artifactId] = {id: event.artifactId, taskId: event.taskId, name: event.name, revision: event.revision, content: event.content, validation: 'not_checked'};
      break;
    }
    case 'validation.finished': {
      const artifact = s.artifacts[event.artifactId];
      if (artifact?.revision === event.revision) artifact.validation = event.result;
      break;
    }
  }
  return s;
}
export function replay(events: OfficeEvent[], at: number): OfficeState {
  return events.filter(e => e.at <= at).reduce(applyEvent, emptyState());
}
export const isStale = (lastSeen: number, now: number, threshold = 30) => now - lastSeen > threshold;
