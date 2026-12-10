import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/**
 * TEST DOUBLE 1: FAKE
 * In-memory database table store untuk mensimulasikan tabel Supabase (tasks, courses, notifications, profiles)
 * tanpa koneksi ke server PostgreSQL/Supabase nyata.
 */
class FakeSupabaseStore {
  private tables: Record<string, Array<Record<string, unknown>>> = {
    tasks: [],
    courses: [],
    notifications: [],
    profiles: [],
  };

  reset() {
    this.tables = {
      tasks: [],
      courses: [],
      notifications: [],
      profiles: [],
    };
  }

  seed(table: string, rows: Array<Record<string, unknown>>) {
    this.tables[table] = [...rows];
  }

  getRows(table: string) {
    return this.tables[table] || [];
  }

  insertRow(table: string, row: Record<string, unknown>) {
    const newRow = {
      id: row.id || `${table}_${this.tables[table].length + 1}`,
      created_at: row.created_at || '2026-10-01T10:00:00.000Z',
      ...row,
    };
    this.tables[table].push(newRow);
    return newRow;
  }

  updateBy(table: string, filters: Array<[string, unknown]>, payload: Record<string, unknown>) {
    const updated: Array<Record<string, unknown>> = [];
    this.tables[table] = this.tables[table].map((row) => {
      const match = filters.every(([k, v]) => row[k] === v);
      if (!match) return row;
      const next = { ...row, ...payload };
      updated.push(next);
      return next;
    });
    return updated;
  }

  deleteBy(table: string, filters: Array<[string, unknown]>) {
    this.tables[table] = this.tables[table].filter(
      (row) => !filters.every(([k, v]) => row[k] === v)
    );
  }
}

const fakeStore = new FakeSupabaseStore();

const mockState = vi.hoisted(() => ({
  isConfigured: true,
  fromImpl: null as ((table: string) => unknown) | null,
}));

vi.mock('../src/lib/supabase', () => ({
  get isSupabaseConfigured() {
    return mockState.isConfigured;
  },
  supabase: {
    from: (table: string) => {
      if (mockState.fromImpl) {
        return mockState.fromImpl(table);
      }
      throw new Error(`No supabase.from implementation set for table: ${table}`);
    },
  },
}));

import {
  createCourse,
  createNotification,
  createTask,
  deleteCourse,
  deleteTask,
  fetchCourses,
  fetchNotifications,
  fetchProfile,
  fetchTasks,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  updateProfile,
  updateTask,
} from '../src/lib/api';

/**
 * Helper untuk membuat query builder berbasis FakeSupabaseStore.
 */
function createFakeTableQuery(table: string) {
  const filters: Array<[string, unknown]> = [];
  let pendingOp: 'select' | 'insert' | 'update' | 'delete' = 'select';
  let pendingPayload: Record<string, unknown> = {};
  let insertedRow: Record<string, unknown> | null = null;

  const execute = () => {
    if (pendingOp === 'select') {
      const rows = fakeStore
        .getRows(table)
        .filter((r) => filters.every(([k, v]) => r[k] === v));
      return { data: rows, error: null };
    }
    if (pendingOp === 'insert') {
      return { data: insertedRow, error: null };
    }
    if (pendingOp === 'update') {
      const updated = fakeStore.updateBy(table, filters, pendingPayload);
      return { data: updated, error: null };
    }
    fakeStore.deleteBy(table, filters);
    return { data: null, error: null };
  };

  const builder: Record<string, unknown> = {
    select: vi.fn(() => builder),
    insert: vi.fn((payload: Record<string, unknown>) => {
      pendingOp = 'insert';
      insertedRow = fakeStore.insertRow(table, payload);
      return builder;
    }),
    update: vi.fn((payload: Record<string, unknown>) => {
      pendingOp = 'update';
      pendingPayload = payload;
      return builder;
    }),
    delete: vi.fn(() => {
      pendingOp = 'delete';
      return builder;
    }),
    eq: vi.fn((col: string, val: unknown) => {
      filters.push([col, val]);
      return builder;
    }),
    order: vi.fn(async () => execute()),
    single: vi.fn(async () => {
      const res = execute();
      const first = Array.isArray(res.data) ? res.data[0] : res.data;
      return { data: first ?? null, error: null };
    }),
    then: (resolve: (value: unknown) => void) => Promise.resolve(execute()).then(resolve),
  };

  return builder;
}

describe('src/lib/api.ts Unit Tests (AAA + Stub, Mock, Fake, Spy)', () => {
  beforeEach(() => {
    mockState.isConfigured = true;
    fakeStore.reset();
    mockState.fromImpl = (table: string) => createFakeTableQuery(table);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Offline / Unconfigured Branch (isSupabaseConfigured = false)', () => {
    test('should return safe fallback values without calling Supabase (Branch Guard)', async () => {
      // Arrange
      mockState.isConfigured = false;

      // Act
      const tasks = await fetchTasks('u1');
      const createdT = await createTask('u1', {
        title: 'T',
        courseId: '',
        courseName: 'PKPL',
        description: '',
        deadlineDate: '',
        deadlineTime: '',
        priority: 'Sedang',
        status: 'Belum Dikerjakan',
        progress: 0,
        subtasks: [],
      });
      const updatedT = await updateTask('t1', { title: 'X' });
      const deletedT = await deleteTask('t1');
      const courses = await fetchCourses('u1');
      const createdC = await createCourse('u1', {
        name: 'PKPL',
        code: 'IF410',
        lecturer: 'Dosen',
        color: 'bg-blue-500',
      });
      const deletedC = await deleteCourse('c1');
      const notifs = await fetchNotifications('u1');
      const createdN = await createNotification('u1', {
        title: 'N',
        message: 'M',
        type: 'system',
        date: 'Baru saja',
        read: false,
      });
      const readOne = await markNotificationAsRead('n1');
      const readAll = await markAllNotificationsAsRead('u1');
      const profile = await fetchProfile('u1');
      const updatedP = await updateProfile('u1', { name: 'Baru' });

      // Assert
      expect(tasks).toEqual([]);
      expect(createdT).toBeNull();
      expect(updatedT).toBeNull();
      expect(deletedT).toBe(false);
      expect(courses).toEqual([]);
      expect(createdC).toBeNull();
      expect(deletedC).toBe(false);
      expect(notifs).toEqual([]);
      expect(createdN).toBeNull();
      expect(readOne).toBe(false);
      expect(readAll).toBe(false);
      expect(profile).toBeNull();
      expect(updatedP).toBe(false);
    });
  });

  describe('TASK API with Fake Store & Mock Query Builder', () => {
    test('should create, fetch, update, and delete task using FakeSupabaseStore (Positive - Fake)', async () => {
      // Arrange
      const userId = 'u_1';

      // Act
      const created = await createTask(userId, {
        title: 'Analisis White-Box Testing',
        courseId: 'c1',
        courseName: 'PKPL',
        description: 'Membuat unit test Vitest',
        deadlineDate: '2026-10-12',
        deadlineTime: '23:59',
        priority: 'Tinggi',
        status: 'Belum Dikerjakan',
        progress: 0,
        notes: 'Gunakan pola AAA',
        subtasks: [{ id: 'st1', title: 'Buat test', completed: false }],
      });
      const fetched = await fetchTasks(userId);
      const updated = await updateTask(created!.id, {
        title: 'Analisis White-Box Final',
        courseId: 'c2',
        courseName: 'RPL',
        description: 'Updated',
        deadlineDate: '2026-10-15',
        deadlineTime: '12:00',
        priority: 'Rendah',
        status: 'Selesai',
        progress: 100,
        notes: 'Done',
        subtasks: [{ id: 'st1', title: 'Buat test', completed: true }],
      });
      const deleted = await deleteTask(created!.id);
      const afterDelete = await fetchTasks(userId);

      // Assert
      expect(created).not.toBeNull();
      expect(created?.title).toBe('Analisis White-Box Testing');
      expect(created?.subtasks).toHaveLength(1);
      expect(fetched).toHaveLength(1);
      expect(updated?.status).toBe('Selesai');
      expect(updated?.progress).toBe(100);
      expect(deleted).toBe(true);
      expect(afterDelete).toHaveLength(0);
    });

    test('should map null/missing optional columns cleanly when fetching tasks (Branch Coverage)', async () => {
      // Arrange
      fakeStore.seed('tasks', [
        {
          id: 't_raw',
          user_id: 'u_1',
          title: 'Raw Task',
          course_id: null,
          course_name: 'Basis Data',
          description: null,
          deadline_date: null,
          deadline_time: null,
          priority: 'Sedang',
          status: 'Belum Dikerjakan',
          progress: null,
          notes: null,
          subtasks: [{ id: 's1', title: 'Sub', completed: false }],
          created_at: null,
        },
      ]);

      // Act
      const list = await fetchTasks('u_1');

      // Assert
      expect(list[0]).toEqual({
        id: 't_raw',
        title: 'Raw Task',
        courseId: '',
        courseName: 'Basis Data',
        description: '',
        deadlineDate: '',
        deadlineTime: '',
        priority: 'Sedang',
        status: 'Belum Dikerjakan',
        progress: 0,
        notes: '',
        subtasks: [{ id: 's1', title: 'Sub', completed: false }],
        createdAt: '',
      });
    });

    test('should handle null data array and null subtasks safely (100% Branch Coverage)', async () => {
      // Arrange: Stub query returning { data: null, error: null }
      const nullDataBuilder: Record<string, unknown> = {
        select: vi.fn(() => nullDataBuilder),
        eq: vi.fn(() => nullDataBuilder),
        order: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
      mockState.fromImpl = () => nullDataBuilder;

      // Act
      const emptyTasks = await fetchTasks('u_1');
      const emptyCourses = await fetchCourses('u_1');
      const emptyNotifs = await fetchNotifications('u_1');

      // Arrange 2: Task row with subtasks: null
      mockState.fromImpl = (table: string) => createFakeTableQuery(table);
      fakeStore.seed('tasks', [
        {
          id: 't_null_sub',
          user_id: 'u_1',
          title: 'Null Subtasks',
          course_name: 'PKPL',
          priority: 'Rendah',
          status: 'Belum Dikerjakan',
          subtasks: null,
        },
      ]);

      // Act 2
      const [mappedTask] = await fetchTasks('u_1');

      // Assert
      expect(emptyTasks).toEqual([]);
      expect(emptyCourses).toEqual([]);
      expect(emptyNotifs).toEqual([]);
      expect(mappedTask.subtasks).toEqual([]);
    });

    test('should verify updateTask sends snake_case payload via Mock', async () => {
      // Arrange: TEST DOUBLE 2: MOCK untuk memverifikasi argumen pemanggilan .update() dan .eq()
      const singleMock = vi.fn().mockResolvedValue({
        data: {
          id: 't1',
          title: 'Tugas',
          course_name: 'PKPL',
          priority: 'Sedang',
          status: 'Selesai',
          subtasks: '[]',
          created_at: '2026-10-01T00:00:00Z',
        },
        error: null,
      });
      const eqMock = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: singleMock }) });
      const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
      mockState.fromImpl = () => ({ update: updateMock });

      // Act
      const result = await updateTask('t1', { status: 'Selesai', progress: 100 });

      // Assert
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'Selesai',
          progress: 100,
          updated_at: expect.any(String),
        })
      );
      expect(eqMock).toHaveBeenCalledWith('id', 't1');
      expect(result?.status).toBe('Selesai');
    });
  });

  describe('COURSE, NOTIFICATION & PROFILE API with Fake Store', () => {
    test('should create, fetch, and delete courses (Positive)', async () => {
      // Arrange
      const userId = 'u_1';

      // Act
      const course = await createCourse(userId, {
        name: 'PKPL',
        code: 'IF405',
        lecturer: 'Briansyah Setio Wiyono',
        color: 'bg-blue-500 text-white',
      });
      const list = await fetchCourses(userId);
      const removed = await deleteCourse(course!.id);

      // Assert
      expect(course?.name).toBe('PKPL');
      expect(list).toHaveLength(1);
      expect(removed).toBe(true);
    });

    test('should map default fallback fields for raw course and notification rows', async () => {
      // Arrange
      fakeStore.seed('courses', [
        { id: 'c_raw', user_id: 'u_1', name: 'RPL', code: null, lecturer: null, color: null },
      ]);
      fakeStore.seed('notifications', [
        {
          id: 'n_raw',
          user_id: 'u_1',
          title: 'Info',
          message: 'Cek',
          type: 'system',
          date: null,
          is_read: null,
          task_id: null,
        },
      ]);

      // Act
      const courses = await fetchCourses('u_1');
      const notifs = await fetchNotifications('u_1');

      // Assert
      expect(courses[0].color).toBe('bg-blue-500 text-white');
      expect(notifs[0].date).toBe('Baru saja');
      expect(notifs[0].read).toBe(false);
    });

    test('should create and mark notifications as read (Positive)', async () => {
      // Arrange
      const userId = 'u_1';

      // Act
      const n1 = await createNotification(userId, {
        title: 'Deadline',
        message: 'Besok',
        type: 'deadline',
        date: 'Hari ini',
        read: false,
        taskId: 't1',
      });
      const n2 = await createNotification(userId, {
        title: 'Reminder',
        message: 'Cek tugas',
        type: 'reminder',
        date: 'Hari ini',
        read: false,
      });
      const markedOne = await markNotificationAsRead(n1!.id);
      const markedAll = await markAllNotificationsAsRead(userId);
      const list = await fetchNotifications(userId);

      // Assert
      expect(n2?.taskId).toBeUndefined();
      expect(markedOne).toBe(true);
      expect(markedAll).toBe(true);
      expect(list.every((n) => n.read)).toBe(true);
    });

    test('should fetch and update user profile (Positive)', async () => {
      // Arrange
      fakeStore.seed('profiles', [{ id: 'u_1', name: 'Achmad', nim: '210401012' }]);

      // Act
      const profile = await fetchProfile('u_1');
      const updated = await updateProfile('u_1', { name: 'Achmad Syahputra' });
      const after = await fetchProfile('u_1');

      // Assert
      expect(profile?.name).toBe('Achmad');
      expect(updated).toBe(true);
      expect(after?.name).toBe('Achmad Syahputra');
    });
  });

  describe('Error Handling Branches with Stub & Spy', () => {
    test('should handle Supabase errors gracefully and log via Spy (Negative - Stub + Spy)', async () => {
      // Arrange: TEST DOUBLE 3: STUB untuk mengembalikan error database tetap
      // TEST DOUBLE 4: SPY untuk memantau pemanggilan console.error
      const dbError = { message: 'Database connection failed' };
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const failingBuilder: Record<string, unknown> = {
        select: vi.fn(() => failingBuilder),
        insert: vi.fn(() => failingBuilder),
        update: vi.fn(() => failingBuilder),
        delete: vi.fn(() => failingBuilder),
        eq: vi.fn(() => failingBuilder),
        order: vi.fn().mockResolvedValue({ data: null, error: dbError }),
        single: vi.fn().mockResolvedValue({ data: null, error: dbError }),
        then: (resolve: (value: unknown) => void) =>
          Promise.resolve({ data: null, error: dbError }).then(resolve),
      };
      mockState.fromImpl = () => failingBuilder;

      // Act
      const tasks = await fetchTasks('u1');
      const createdT = await createTask('u1', {
        title: 'Fail',
        courseId: '',
        courseName: 'PKPL',
        description: '',
        deadlineDate: '',
        deadlineTime: '',
        priority: 'Sedang',
        status: 'Belum Dikerjakan',
        progress: 0,
        subtasks: [],
      });
      const updatedT = await updateTask('t1', { title: 'Fail' });
      const deletedT = await deleteTask('t1');
      const courses = await fetchCourses('u1');
      const createdC = await createCourse('u1', {
        name: 'Fail',
        code: 'X',
        lecturer: 'Y',
        color: 'bg-blue-500',
      });
      const deletedC = await deleteCourse('c1');
      const notifs = await fetchNotifications('u1');
      const createdN = await createNotification('u1', {
        title: 'Fail',
        message: 'Err',
        type: 'system',
        date: 'Now',
        read: false,
      });
      const readOne = await markNotificationAsRead('n1');
      const readAll = await markAllNotificationsAsRead('u1');
      const profile = await fetchProfile('u1');
      const updatedP = await updateProfile('u1', { name: 'Fail' });

      // Assert
      expect(tasks).toEqual([]);
      expect(createdT).toBeNull();
      expect(updatedT).toBeNull();
      expect(deletedT).toBe(false);
      expect(courses).toEqual([]);
      expect(createdC).toBeNull();
      expect(deletedC).toBe(false);
      expect(notifs).toEqual([]);
      expect(createdN).toBeNull();
      expect(readOne).toBe(false);
      expect(readAll).toBe(false);
      expect(profile).toBeNull();
      expect(updatedP).toBe(false);
      expect(errorSpy).toHaveBeenCalledTimes(13);
    });
  });
});
