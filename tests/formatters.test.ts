import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  formatDateID,
  getDaysRemaining,
  getPriorityBadge,
  getStatusBadge,
} from '../src/utils/formatters';

describe('formatters utilities (White-Box & AAA)', () => {
  beforeEach(() => {
    // Gunakan Fake Timer untuk mengisolasi ketergantungan pada waktu sistem (new Date())
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-01T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('formatDateID', () => {
    test('should format valid date string in Indonesian locale (Positive)', () => {
      // Arrange
      const inputDate = '2026-10-05';
      const localeSpy = vi.spyOn(Date.prototype, 'toLocaleDateString');

      // Act
      const result = formatDateID(inputDate);

      // Assert
      expect(localeSpy).toHaveBeenCalledWith('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      expect(result).toContain('2026');
      expect(result.length).toBeGreaterThan(0);
    });

    test('should return empty string when date string is empty (Negative)', () => {
      // Arrange
      const inputDate = '';

      // Act
      const result = formatDateID(inputDate);

      // Assert
      expect(result).toBe('');
    });
  });

  describe('getDaysRemaining (100% Statement & Branch Coverage)', () => {
    test('should return empty default object when dateStr is empty (Branch B2)', () => {
      // Arrange
      const dateStr = '';

      // Act
      const result = getDaysRemaining(dateStr);

      // Assert
      expect(result).toEqual({ text: '', urgent: false, expired: false });
    });

    test('should mark deadline as expired when target date is in the past (Branch B3)', () => {
      // Arrange
      const pastDate = '2026-09-28';

      // Act
      const result = getDaysRemaining(pastDate);

      // Assert
      expect(result.expired).toBe(true);
      expect(result.urgent).toBe(true);
      expect(result.text).toMatch(/^Lewat \d+ hari$/);
    });

    test('should return "Hari ini" when target date is today (Branch B5)', () => {
      // Arrange
      const todayDate = '2026-10-01';

      // Act
      const result = getDaysRemaining(todayDate);

      // Assert
      expect(result).toEqual({ text: 'Hari ini', urgent: true, expired: false });
    });

    test('should return "Besok" when target date is 1 day ahead (Branch B7)', () => {
      // Arrange
      const tomorrowDate = '2026-10-02';

      // Act
      const result = getDaysRemaining(tomorrowDate);

      // Assert
      expect(result).toEqual({ text: 'Besok', urgent: true, expired: false });
    });

    test('should mark as urgent when target date is 2-3 days ahead (Branch B8 true)', () => {
      // Arrange
      const nearDate = '2026-10-04';

      // Act
      const result = getDaysRemaining(nearDate);

      // Assert
      expect(result).toEqual({ text: '3 hari lagi', urgent: true, expired: false });
    });

    test('should mark as non-urgent when target date is more than 3 days ahead (Branch B8 false)', () => {
      // Arrange
      const futureDate = '2026-10-10';

      // Act
      const result = getDaysRemaining(futureDate);

      // Assert
      expect(result).toEqual({ text: '9 hari lagi', urgent: false, expired: false });
    });
  });

  describe('getPriorityBadge', () => {
    test('should return correct badge config for Tinggi, Sedang, and Rendah', () => {
      // Arrange
      const priorities = ['Tinggi', 'Sedang', 'Rendah'] as const;

      // Act
      const results = priorities.map((p) => getPriorityBadge(p));

      // Assert
      expect(results[0].label).toBe('Prioritas Tinggi');
      expect(results[0].dotColor).toBe('bg-rose-500');
      expect(results[1].label).toBe('Prioritas Sedang');
      expect(results[1].dotColor).toBe('bg-amber-500');
      expect(results[2].label).toBe('Prioritas Rendah');
      expect(results[2].dotColor).toBe('bg-sky-500');
    });
  });

  describe('getStatusBadge', () => {
    test('should return correct badge config for all TaskStatus values', () => {
      // Arrange
      const statuses = ['Belum Dikerjakan', 'Sedang Dikerjakan', 'Selesai'] as const;

      // Act
      const results = statuses.map((s) => getStatusBadge(s));

      // Assert
      expect(results[0].label).toBe('Belum Dikerjakan');
      expect(results[1].label).toBe('Sedang Dikerjakan');
      expect(results[2].label).toBe('Selesai');
    });
  });
});
