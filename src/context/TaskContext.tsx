import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { Task, Course, NotificationItem, ActiveTab, TaskStatus } from '../types';
import { INITIAL_TASKS, INITIAL_COURSES, INITIAL_NOTIFICATIONS } from '../data/initialData';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  fetchTasks,
  createTask as apiCreateTask,
  updateTask as apiUpdateTask,
  deleteTask as apiDeleteTask,
  fetchCourses,
  createCourse as apiCreateCourse,
  deleteCourse as apiDeleteCourse,
  fetchNotifications,
  createNotification as apiCreateNotification,
  markNotificationAsRead as apiMarkRead,
  markAllNotificationsAsRead as apiMarkAllRead,
} from '../lib/api';

interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'danger';
  text: string;
}

interface TaskContextType {
  tasks: Task[];
  courses: Course[];
  notifications: NotificationItem[];
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isApiLoading: boolean;

  // Search & Filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  statusFilter: string;
  setStatusFilter: (filter: string) => void;
  priorityFilter: string;
  setPriorityFilter: (filter: string) => void;
  courseFilter: string;
  setCourseFilter: (courseId: string) => void;

  // Task Actions
  addTask: (taskData: Omit<Task, 'id' | 'createdAt'>) => Promise<void>;
  updateTask: (id: string, taskData: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  toggleTaskStatus: (id: string, status?: TaskStatus) => Promise<void>;
  toggleSubtask: (taskId: string, subtaskId: string) => Promise<void>;

  // Course Actions
  addCourse: (courseData: Omit<Course, 'id'>) => Promise<void>;
  deleteCourse: (id: string) => Promise<void>;

  // Notification Actions
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  unreadNotificationsCount: number;

  // Modal & Selection state
  selectedTaskDetail: Task | null;
  setSelectedTaskDetail: (task: Task | null) => void;
  selectedTaskEdit: Task | null;
  setSelectedTaskEdit: (task: Task | null) => void;
  isAddTaskOpen: boolean;
  setIsAddTaskOpen: (open: boolean) => void;
  isAddCourseOpen: boolean;
  setIsAddCourseOpen: (open: boolean) => void;

  // Toast
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'info' | 'warning' | 'danger') => void;
  removeToast: (id: string) => void;

  // Reset
  resetAllData: () => void;

  // API sync
  syncWithSupabase: (userId: string) => Promise<void>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>(() => {
    // Mode Supabase: selalu mulai kosong, data akan di-sync dari cloud
    if (isSupabaseConfigured) return [];
    const saved = localStorage.getItem('taskmate_tasks');
    return saved ? JSON.parse(saved) : INITIAL_TASKS;
  });

  const [courses, setCourses] = useState<Course[]>(() => {
    // Mode Supabase: selalu mulai kosong, data akan di-sync dari cloud
    if (isSupabaseConfigured) return [];
    const saved = localStorage.getItem('taskmate_courses');
    return saved ? JSON.parse(saved) : INITIAL_COURSES;
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    // Mode Supabase: selalu mulai kosong, data akan di-sync dari cloud
    if (isSupabaseConfigured) return [];
    const saved = localStorage.getItem('taskmate_notifications');
    return saved ? JSON.parse(saved) : INITIAL_NOTIFICATIONS;
  });

  const [isApiLoading, setIsApiLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [priorityFilter, setPriorityFilter] = useState('Semua');
  const [courseFilter, setCourseFilter] = useState('Semua');

  const [selectedTaskDetail, setSelectedTaskDetail] = useState<Task | null>(null);
  const [selectedTaskEdit, setSelectedTaskEdit] = useState<Task | null>(null);
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(false);
  const [isAddCourseOpen, setIsAddCourseOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // ── Persist ke localStorage (tetap berfungsi offline) ──
  useEffect(() => { localStorage.setItem('taskmate_tasks', JSON.stringify(tasks)); }, [tasks]);
  useEffect(() => { localStorage.setItem('taskmate_courses', JSON.stringify(courses)); }, [courses]);
  useEffect(() => { localStorage.setItem('taskmate_notifications', JSON.stringify(notifications)); }, [notifications]);

  // ── Toast ─────────────────────────────────────────────
  const showToast = (text: string, type: 'success' | 'info' | 'warning' | 'danger' = 'success') => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => removeToast(id), 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // ── Sync dari Supabase ────────────────────────────────
  const syncWithSupabase = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured || !userId) return;
    setIsApiLoading(true);
    try {
      const [remoteTasks, remoteCourses, remoteNotifs] = await Promise.all([
        fetchTasks(userId),
        fetchCourses(userId),
        fetchNotifications(userId),
      ]);

      // Set data dari Supabase (bisa kosong untuk user baru — ini yang benar)
      setTasks(remoteTasks);
      setCourses(remoteCourses);
      setNotifications(remoteNotifs);
    } catch (err) {
      console.error('[TaskContext] syncWithSupabase error:', err);
    } finally {
      setIsApiLoading(false);
    }
  }, []);

  // ── Helper: ambil user ID ─────────────────────────────
  const getCurrentUserId = (): string | null => {
    return (window as unknown as Record<string, unknown>).__taskmate_user_id as string | null;
  };

  // ── ADD TASK ──────────────────────────────────────────
  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt'>) => {
    const userId = getCurrentUserId();

    if (isSupabaseConfigured && userId) {
      const created = await apiCreateTask(userId, taskData);
      if (created) {
        setTasks((prev) => [created, ...prev]);
        showToast('Tugas berhasil ditambahkan! ✨', 'success');
        // Buat notifikasi di Supabase
        await apiCreateNotification(userId, {
          title: 'Tugas Baru Dibuat 📝',
          message: `Tugas "${created.title}" telah ditambahkan ke jadwal.`,
          type: 'new',
          date: 'Baru saja',
          read: false,
          taskId: created.id,
        });
        return;
      }
    }

    // Fallback lokal
    const newTask: Task = {
      ...taskData,
      id: 'task_' + Date.now(),
      createdAt: new Date().toISOString().split('T')[0],
    };
    setTasks((prev) => [newTask, ...prev]);
    showToast('Tugas berhasil ditambahkan! ✨', 'success');
    const newNotif: NotificationItem = {
      id: 'n_' + Date.now(),
      title: 'Tugas Baru Dibuat 📝',
      message: `Tugas "${newTask.title}" telah ditambahkan ke jadwal.`,
      type: 'new',
      date: 'Baru saja',
      read: false,
      taskId: newTask.id,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  // ── UPDATE TASK ───────────────────────────────────────
  const updateTask = async (id: string, taskData: Partial<Task>) => {
    // Optimistic update (UI langsung berubah)
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...taskData } : t)));
    if (selectedTaskDetail?.id === id) {
      setSelectedTaskDetail((prev) => (prev ? { ...prev, ...taskData } : null));
    }
    showToast('Tugas berhasil diperbarui! 👍', 'info');

    if (isSupabaseConfigured) {
      await apiUpdateTask(id, taskData);
    }
  };

  // ── DELETE TASK ───────────────────────────────────────
  const deleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (selectedTaskDetail?.id === id) setSelectedTaskDetail(null);
    showToast('Tugas telah dihapus', 'warning');

    if (isSupabaseConfigured) {
      await apiDeleteTask(id);
    }
  };

  // ── TOGGLE TASK STATUS ────────────────────────────────
  const toggleTaskStatus = async (id: string, targetStatus?: TaskStatus) => {
    let updatedTask: Task | null = null;

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        let nextStatus: TaskStatus = targetStatus || t.status;
        if (!targetStatus) {
          if (t.status === 'Belum Dikerjakan') nextStatus = 'Sedang Dikerjakan';
          else if (t.status === 'Sedang Dikerjakan') nextStatus = 'Selesai';
          else nextStatus = 'Belum Dikerjakan';
        }
        const nextProgress = nextStatus === 'Selesai' ? 100 : nextStatus === 'Belum Dikerjakan' ? 0 : Math.max(t.progress, 50);
        const updatedSubtasks = t.subtasks.map(st => ({ ...st, completed: nextStatus === 'Selesai' }));
        const updated = { ...t, status: nextStatus, progress: nextProgress, subtasks: updatedSubtasks };
        updatedTask = updated;
        if (selectedTaskDetail?.id === id) setSelectedTaskDetail(updated);
        return updated;
      })
    );

    showToast('Status tugas diperbarui', 'info');

    if (isSupabaseConfigured && updatedTask) {
      const t = updatedTask as Task;
      await apiUpdateTask(id, {
        status: t.status,
        progress: t.progress,
        subtasks: t.subtasks,
      });
    }
  };

  // ── TOGGLE SUBTASK ────────────────────────────────────
  const toggleSubtask = async (taskId: string, subtaskId: string) => {
    let updatedTask: Task | null = null;

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const updatedSubtasks = t.subtasks.map((st) =>
          st.id === subtaskId ? { ...st, completed: !st.completed } : st
        );
        const completedCount = updatedSubtasks.filter((st) => st.completed).length;
        const newProgress = updatedSubtasks.length > 0
          ? Math.round((completedCount / updatedSubtasks.length) * 100)
          : t.progress;
        let newStatus: TaskStatus = t.status;
        if (newProgress === 100) newStatus = 'Selesai';
        else if (newProgress > 0 && t.status === 'Belum Dikerjakan') newStatus = 'Sedang Dikerjakan';
        const updated = { ...t, subtasks: updatedSubtasks, progress: newProgress, status: newStatus };
        updatedTask = updated;
        if (selectedTaskDetail?.id === taskId) setSelectedTaskDetail(updated);
        return updated;
      })
    );

    if (isSupabaseConfigured && updatedTask) {
      const t = updatedTask as Task;
      await apiUpdateTask(taskId, {
        subtasks: t.subtasks,
        progress: t.progress,
        status: t.status,
      });
    }
  };

  // ── ADD COURSE ────────────────────────────────────────
  const addCourse = async (courseData: Omit<Course, 'id'>) => {
    const userId = getCurrentUserId();

    if (isSupabaseConfigured && userId) {
      const created = await apiCreateCourse(userId, courseData);
      if (created) {
        setCourses((prev) => [...prev, created]);
        showToast(`Mata kuliah ${created.name} berhasil ditambahkan`, 'success');
        return;
      }
    }

    // Fallback lokal
    const newCourse: Course = { ...courseData, id: 'c_' + Date.now() };
    setCourses((prev) => [...prev, newCourse]);
    showToast(`Mata kuliah ${newCourse.name} berhasil ditambahkan`, 'success');
  };

  // ── DELETE COURSE ─────────────────────────────────────
  const deleteCourse = async (id: string) => {
    setCourses((prev) => prev.filter((c) => c.id !== id));
    showToast('Mata kuliah dihapus', 'warning');

    if (isSupabaseConfigured) {
      await apiDeleteCourse(id);
    }
  };

  // ── NOTIFICATIONS ─────────────────────────────────────
  const markNotificationRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    if (isSupabaseConfigured) {
      await apiMarkRead(id);
    }
  };

  const markAllNotificationsRead = async () => {
    const userId = getCurrentUserId();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('Semua notifikasi ditandai dibaca', 'info');
    if (isSupabaseConfigured && userId) {
      await apiMarkAllRead(userId);
    }
  };

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  // ── RESET ALL DATA ────────────────────────────────────
  const resetAllData = () => {
    setTasks(INITIAL_TASKS);
    setCourses(INITIAL_COURSES);
    setNotifications(INITIAL_NOTIFICATIONS);
    localStorage.removeItem('taskmate_tasks');
    localStorage.removeItem('taskmate_courses');
    localStorage.removeItem('taskmate_notifications');
    showToast('Data aplikasi berhasil di-reset ke versi awal', 'info');
  };

  return (
    <TaskContext.Provider
      value={{
        tasks,
        courses,
        notifications,
        activeTab,
        setActiveTab,
        isApiLoading,
        searchQuery,
        setSearchQuery,
        statusFilter,
        setStatusFilter,
        priorityFilter,
        setPriorityFilter,
        courseFilter,
        setCourseFilter,
        addTask,
        updateTask,
        deleteTask,
        toggleTaskStatus,
        toggleSubtask,
        addCourse,
        deleteCourse,
        markNotificationRead,
        markAllNotificationsRead,
        unreadNotificationsCount,
        selectedTaskDetail,
        setSelectedTaskDetail,
        selectedTaskEdit,
        setSelectedTaskEdit,
        isAddTaskOpen,
        setIsAddTaskOpen,
        isAddCourseOpen,
        setIsAddCourseOpen,
        toasts,
        showToast,
        removeToast,
        resetAllData,
        syncWithSupabase,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
};

export const useTask = () => {
  const context = useContext(TaskContext);
  if (!context) throw new Error('useTask must be used within TaskProvider');
  return context;
};
