import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Task, Course, NotificationItem } from '../types';

// ======================================================
// TASK API — CRUD operasi tugas dengan Supabase
// ======================================================

/**
 * Mengambil semua tugas milik user yang sedang login
 */
export async function fetchTasks(userId: string): Promise<Task[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[API] fetchTasks error:', error.message);
    return [];
  }

  // Konversi format snake_case Supabase → camelCase aplikasi
  return (data || []).map(mapRowToTask);
}

/**
 * Menambahkan tugas baru ke database
 */
export async function createTask(
  userId: string,
  task: Omit<Task, 'id' | 'createdAt'>
): Promise<Task | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: userId,
      title: task.title,
      course_id: task.courseId || null,
      course_name: task.courseName,
      description: task.description,
      deadline_date: task.deadlineDate,
      deadline_time: task.deadlineTime,
      priority: task.priority,
      status: task.status,
      progress: task.progress,
      notes: task.notes,
      subtasks: JSON.stringify(task.subtasks),
    })
    .select()
    .single();

  if (error) {
    console.error('[API] createTask error:', error.message);
    return null;
  }

  return mapRowToTask(data);
}

/**
 * Memperbarui data tugas yang sudah ada
 */
export async function updateTask(
  taskId: string,
  updates: Partial<Task>
): Promise<Task | null> {
  if (!isSupabaseConfigured) return null;

  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.courseId !== undefined) payload.course_id = updates.courseId;
  if (updates.courseName !== undefined) payload.course_name = updates.courseName;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.deadlineDate !== undefined) payload.deadline_date = updates.deadlineDate;
  if (updates.deadlineTime !== undefined) payload.deadline_time = updates.deadlineTime;
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.progress !== undefined) payload.progress = updates.progress;
  if (updates.notes !== undefined) payload.notes = updates.notes;
  if (updates.subtasks !== undefined) payload.subtasks = JSON.stringify(updates.subtasks);
  payload.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('tasks')
    .update(payload)
    .eq('id', taskId)
    .select()
    .single();

  if (error) {
    console.error('[API] updateTask error:', error.message);
    return null;
  }

  return mapRowToTask(data);
}

/**
 * Menghapus tugas dari database
 */
export async function deleteTask(taskId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId);

  if (error) {
    console.error('[API] deleteTask error:', error.message);
    return false;
  }

  return true;
}

// ======================================================
// COURSE API — CRUD operasi mata kuliah
// ======================================================

/**
 * Mengambil semua mata kuliah milik user
 */
export async function fetchCourses(userId: string): Promise<Course[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[API] fetchCourses error:', error.message);
    return [];
  }

  return (data || []).map(mapRowToCourse);
}

/**
 * Menambahkan mata kuliah baru
 */
export async function createCourse(
  userId: string,
  course: Omit<Course, 'id'>
): Promise<Course | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('courses')
    .insert({
      user_id: userId,
      name: course.name,
      code: course.code,
      lecturer: course.lecturer,
      color: course.color,
    })
    .select()
    .single();

  if (error) {
    console.error('[API] createCourse error:', error.message);
    return null;
  }

  return mapRowToCourse(data);
}

/**
 * Menghapus mata kuliah dari database
 */
export async function deleteCourse(courseId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;

  const { error } = await supabase
    .from('courses')
    .delete()
    .eq('id', courseId);

  if (error) {
    console.error('[API] deleteCourse error:', error.message);
    return false;
  }

  return true;
}

// ======================================================
// NOTIFICATION API
// ======================================================

/**
 * Mengambil semua notifikasi milik user
 */
export async function fetchNotifications(userId: string): Promise<NotificationItem[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[API] fetchNotifications error:', error.message);
    return [];
  }

  return (data || []).map(mapRowToNotification);
}

/**
 * Membuat notifikasi baru
 */
export async function createNotification(
  userId: string,
  notif: Omit<NotificationItem, 'id'>
): Promise<NotificationItem | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      title: notif.title,
      message: notif.message,
      type: notif.type,
      date: notif.date,
      is_read: notif.read,
      task_id: notif.taskId || null,
    })
    .select()
    .single();

  if (error) {
    console.error('[API] createNotification error:', error.message);
    return null;
  }

  return mapRowToNotification(data);
}

/**
 * Menandai notifikasi sudah dibaca
 */
export async function markNotificationAsRead(notifId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notifId);

  if (error) {
    console.error('[API] markNotificationAsRead error:', error.message);
    return false;
  }

  return true;
}

/**
 * Menandai semua notifikasi user sudah dibaca
 */
export async function markAllNotificationsAsRead(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    console.error('[API] markAllNotificationsAsRead error:', error.message);
    return false;
  }

  return true;
}

// ======================================================
// PROFILE API
// ======================================================

/**
 * Mengambil profil user dari database
 */
export async function fetchProfile(userId: string) {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('[API] fetchProfile error:', error.message);
    return null;
  }

  return data;
}

/**
 * Memperbarui profil user
 */
export async function updateProfile(
  userId: string,
  updates: {
    name?: string;
    nim?: string;
    major?: string;
    university?: string;
    avatar_url?: string;
  }
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;

  const { error } = await supabase
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    console.error('[API] updateProfile error:', error.message);
    return false;
  }

  return true;
}

// ======================================================
// Helper: konversi format database → format aplikasi
// ======================================================

function mapRowToTask(row: Record<string, unknown>): Task {
  return {
    id: row.id as string,
    title: row.title as string,
    courseId: (row.course_id as string) || '',
    courseName: row.course_name as string,
    description: (row.description as string) || '',
    deadlineDate: (row.deadline_date as string) || '',
    deadlineTime: (row.deadline_time as string) || '',
    priority: row.priority as Task['priority'],
    status: row.status as Task['status'],
    progress: (row.progress as number) || 0,
    notes: (row.notes as string) || '',
    subtasks: typeof row.subtasks === 'string'
      ? JSON.parse(row.subtasks)
      : (row.subtasks as Task['subtasks']) || [],
    createdAt: ((row.created_at as string) || '').split('T')[0],
  };
}

function mapRowToCourse(row: Record<string, unknown>): Course {
  return {
    id: row.id as string,
    name: row.name as string,
    code: (row.code as string) || '',
    lecturer: (row.lecturer as string) || '',
    color: (row.color as string) || 'bg-blue-500 text-white',
  };
}

function mapRowToNotification(row: Record<string, unknown>): NotificationItem {
  return {
    id: row.id as string,
    title: row.title as string,
    message: row.message as string,
    type: row.type as NotificationItem['type'],
    date: (row.date as string) || 'Baru saja',
    read: (row.is_read as boolean) || false,
    taskId: (row.task_id as string) || undefined,
  };
}
