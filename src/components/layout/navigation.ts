import {
  LayoutDashboard,
  CheckSquare,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  FolderKanban,
  Sparkles,
  BarChart3,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { NavSection } from '@/types';

export interface NavItemConfig {
  id: NavSection;
  label: string;
  description: string;
  icon: LucideIcon;
  group: 'workspace' | 'planning' | 'intelligence' | 'system';
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Executive overview of tasks, deadlines, and velocity',
    icon: LayoutDashboard,
    group: 'workspace',
  },
  {
    id: 'my-tasks',
    label: 'My Tasks',
    description: 'Manage, filter, prioritize, and organize all work items',
    icon: CheckSquare,
    group: 'workspace',
  },
  {
    id: 'today',
    label: 'Today',
    description: 'High-focus queue scheduled or due today',
    icon: CalendarClock,
    group: 'planning',
  },
  {
    id: 'upcoming',
    label: 'Upcoming',
    description: 'Forward schedule and upcoming project milestones',
    icon: CalendarRange,
    group: 'planning',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Daily, weekly, and monthly schedule timeline',
    icon: CalendarDays,
    group: 'planning',
  },
  {
    id: 'categories',
    label: 'Categories',
    description: 'Organize tasks across teams, courses, and workstreams',
    icon: FolderKanban,
    group: 'workspace',
  },
  {
    id: 'ai-assistant',
    label: 'AI Assistant',
    description: 'Gemini-powered planning, task breakdown, and scheduling',
    icon: Sparkles,
    group: 'intelligence',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    description: 'Completion trends, distribution, and productivity insights',
    icon: BarChart3,
    group: 'intelligence',
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Workspace preferences, appearance, notifications, and account',
    icon: Settings,
    group: 'system',
  },
];

export const NAV_GROUPS: Array<{
  key: NavItemConfig['group'];
  label: string;
}> = [
  { key: 'workspace', label: 'Workspace' },
  { key: 'planning', label: 'Schedule' },
  { key: 'intelligence', label: 'Intelligence' },
  { key: 'system', label: 'Configuration' },
];
