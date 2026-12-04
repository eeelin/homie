export interface Timer {
  id: string;
  taskId: string;
  dueAt: string;
  mode: "agent_follow_up" | "fixed_reminder";
}

export interface TimerScheduler {
  enqueueDue(now: string): Promise<number>;
}
