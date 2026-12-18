import { useState } from 'react';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { TaskProvider, useTasks } from '@/contexts/TaskContext';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AppShell } from '@/components/layout/AppShell';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { DashboardPage } from '@/pages/DashboardPage';
import { MyTasksPage } from '@/pages/MyTasksPage';
import { TodayPage } from '@/pages/TodayPage';
import { UpcomingPage } from '@/pages/UpcomingPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { AIAssistantPage } from '@/pages/AIAssistantPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import type { NavSection, Task } from '@/types';

function SmartTaskWorkspace() {
  const { tasks } = useTasks();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultDueDate, setDefaultDueDate] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const openCreateModal = (dueDate: string | null = null) => {
    setEditingTask(null);
    setDefaultDueDate(dueDate);
    setFormModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setDefaultDueDate(null);
    setFormModalOpen(true);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim() && activeSection !== 'my-tasks') {
      setActiveSection('my-tasks');
    }
  };

  const handleOpenCategoryTasks = (catId: string) => {
    setCategoryFilter(catId);
    setActiveSection('my-tasks');
  };

  const renderPage = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <DashboardPage
            onOpenNewTask={() => openCreateModal()}
            onNavigate={setActiveSection}
            onSelectTask={(t) => setSelectedTaskId(t.id)}
          />
        );
      case 'my-tasks':
        return (
          <MyTasksPage
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            initialCategoryFilter={categoryFilter}
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            onEditTask={openEditModal}
            onOpenNewTask={() => openCreateModal()}
          />
        );
      case 'today':
        return (
          <TodayPage
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            onEditTask={openEditModal}
            onOpenNewTask={(due) => openCreateModal(due ?? null)}
          />
        );
      case 'upcoming':
        return (
          <UpcomingPage
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            onEditTask={openEditModal}
            onOpenNewTask={(due) => openCreateModal(due ?? null)}
          />
        );
      case 'calendar':
        return (
          <CalendarPage
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            onOpenNewTask={(due) => openCreateModal(due ?? null)}
          />
        );
      case 'categories':
        return <CategoriesPage onOpenCategoryTasks={handleOpenCategoryTasks} />;
      case 'ai-assistant':
        return <AIAssistantPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={(sec) => {
          if (sec !== 'my-tasks') setCategoryFilter('all');
          setActiveSection(sec);
        }}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onOpenNewTask={() => openCreateModal()}
        onOpenTaskById={(taskId) => setSelectedTaskId(taskId)}
      >
        {renderPage()}
      </AppShell>

      <TaskFormModal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        editingTask={editingTask}
        defaultDueDate={defaultDueDate}
        defaultCategoryId={categoryFilter !== 'all' ? categoryFilter : null}
      />

      <TaskDetailDrawer
        task={selectedTask}
        onClose={() => setSelectedTaskId(null)}
        onEdit={(task) => openEditModal(task)}
      />
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <ProtectedRoute>
            <TaskProvider>
              <NotificationProvider>
                <SmartTaskWorkspace />
              </NotificationProvider>
            </TaskProvider>
          </ProtectedRoute>
          <ToastContainer />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
