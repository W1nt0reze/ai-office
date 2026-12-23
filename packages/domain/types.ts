export type WorkStatus = 'running' | 'waiting_human' | 'completed' | 'failed' | 'blocked';
export type Activity = 'research' | 'build' | 'validate' | 'human';
export type Validation = 'not_checked' | 'running' | 'passed' | 'failed';
export interface Task {id: string; title: string; status: WorkStatus; assignee?: string}
export interface Agent {id: string; name: string; taskId: string; activity: Activity; status: WorkStatus; lastSeen: number}
export interface Artifact {id: string; taskId: string; name: string; revision: number; validation: Validation; content: string}
export interface Attention {id: string; taskId: string; agentId: string; question: string; resolved: boolean}
export type OfficeEvent = {
  schemaVersion: 1; id: string; seq: number; at: number; projectId: string;
} & (
  | {type: 'task.created'; taskId: string; title: string; assignee?: string}
  | {type: 'task.status'; taskId: string; status: WorkStatus}
  | {type: 'agent.activity'; agentId: string; taskId: string; name: string; activity: Activity; status: WorkStatus}
  | {type: 'heartbeat'; agentId: string}
  | {type: 'agent.log'; agentId: string; taskId: string; message: string}
  | {type: 'attention.requested'; requestId: string; taskId: string; agentId: string; question: string}
  | {type: 'attention.resolved'; requestId: string}
  | {type: 'artifact.created'; artifactId: string; taskId: string; name: string; revision: number; content: string}
  | {type: 'validation.finished'; artifactId: string; revision: number; result: 'passed' | 'failed'}
  | {type: 'handoff'; taskId: string; from: string; to: string; label?: string}
  | {type: 'tool.failed'; taskId: string; agentId: string; message: string}
);
export interface OfficeState {tasks: Record<string, Task>; agents: Record<string, Agent>; artifacts: Record<string, Artifact>; attention: Record<string, Attention>; cursor: number}
