export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export type NavSection =
  | 'dashboard'
  | 'my-tasks'
  | 'today'
  | 'upcoming'
  | 'calendar'
  | 'categories'
  | 'ai-assistant'
  | 'analytics'
  | 'settings';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  browser_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string | null;
  created_at: string;
}

export interface Subtask {
  id: string;
  task_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  position: number;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  tags: string[];
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  subtasks?: Subtask[];
  category?: Category | null;
}

export type NotificationType = 'deadline' | 'overdue' | 'daily_reminder' | 'system';

export interface AppNotification {
  id: string;
  user_id: string;
  task_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationSettings {
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  browser_notifications_enabled: boolean;
  deadline_alerts_enabled: boolean;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  task_id: string | null;
  action: string;
  details: string | null;
  created_at: string;
}

export interface AIGeneratedSubtask {
  title: string;
}

export interface AIGeneratedTask {
  title: string;
  description: string;
  priority: TaskPriority;
  suggested_start_date: string | null;
  suggested_due_date: string | null;
  estimated_minutes: number | null;
  tags: string[];
  subtasks: AIGeneratedSubtask[];
}

export interface AIScheduleBlock {
  date: string;
  time_block: string;
  task_title: string;
  focus: string;
}

export interface AITaskPlanResponse {
  summary: string;
  recommended_schedule: AIScheduleBlock[];
  tasks: AIGeneratedTask[];
}

export interface AIProductivityAnalysis {
  productivity_summary: string;
  bottlenecks: string[];
  priority_recommendations: Array<{
    task_title: string;
    recommended_priority: string;
    reason: string;
  }>;
  improvements: string[];
  suggested_daily_schedule: Array<{
    time_block: string;
    task_title: string;
    rationale: string;
  }>;
}
