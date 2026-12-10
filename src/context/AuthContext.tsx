import React, { createContext, useContext, useState, useEffect } from 'react';
import type { UserProfile } from '../types';
import { INITIAL_USER } from '../data/initialData';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { fetchProfile, updateProfile as updateProfileAPI } from '../lib/api';

export interface RegisteredUser extends UserProfile {
  password?: string;
  role?: 'mahasiswa' | 'dosen' | 'admin';
}

interface AuthResult {
  success: boolean;
  message: string;
  resetCode?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isOnboardingCompleted: boolean;
  user: UserProfile;
  registeredUsers: RegisteredUser[];
  isLoading: boolean;
  // Mode koneksi: 'supabase' = cloud, 'local' = localStorage
  authMode: 'supabase' | 'local';
  login: (email: string, password?: string) => Promise<AuthResult>;
  register: (name: string, email: string, nim: string, major: string, password?: string, role?: 'mahasiswa' | 'dosen' | 'admin') => Promise<AuthResult>;
  forgotPassword: (email: string) => Promise<AuthResult>;
  resetPassword: (email: string, code: string, newPassword?: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  updateProfile: (updatedUser: Partial<UserProfile>) => Promise<void>;
}

const DEFAULT_USERS: RegisteredUser[] = [
  {
    ...INITIAL_USER,
    password: 'password123',
    role: 'mahasiswa',
  },
  {
    name: 'Siti Aminah',
    nim: '210401045',
    major: 'Sistem Informasi',
    university: 'Universitas Nusa Bangsa',
    email: 'siti.aminah@student.ac.id',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    password: 'password123',
    role: 'mahasiswa',
  },
  {
    name: 'Dr. Hendra Wijaya, M.T.',
    nim: '1985031201',
    major: 'Teknik Informatika (Dosen)',
    university: 'Universitas Nusa Bangsa',
    email: 'hendra.wijaya@lecturer.ac.id',
    avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    password: 'password123',
    role: 'dosen',
  }
];

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // ── Mode deteksi ──────────────────────────────────────
  const authMode: 'supabase' | 'local' = isSupabaseConfigured ? 'supabase' : 'local';

  // ── State ─────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState<boolean>(() => {
    const saved = localStorage.getItem('taskmate_onboarded');
    return saved ? JSON.parse(saved) : true;
  });
  const [user, setUser] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('taskmate_user');
    return saved ? JSON.parse(saved) : INITIAL_USER;
  });
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUser[]>(() => {
    const saved = localStorage.getItem('taskmate_registered_users');
    return saved ? JSON.parse(saved) : DEFAULT_USERS;
  });
  const [activeResetCode, setActiveResetCode] = useState<{ email: string; code: string } | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // ── Init: cek session Supabase saat app pertama load ──
  useEffect(() => {
    if (!isSupabaseConfigured) {
      // Mode lokal: cek localStorage seperti sebelumnya
      const saved = localStorage.getItem('taskmate_auth');
      setIsAuthenticated(saved ? JSON.parse(saved) : false);
      setIsLoading(false);
      return;
    }

    // Mode Supabase: cek session aktif
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        setIsAuthenticated(true);
        setCurrentUserId(session.user.id);
        await loadUserProfile(session.user.id, session.user.email || '');
      }
      setIsLoading(false);
    });

    // Listener untuk perubahan auth state (login/logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          setIsAuthenticated(true);
          setCurrentUserId(session.user.id);
          await loadUserProfile(session.user.id, session.user.email || '');
        } else if (event === 'SIGNED_OUT') {
          setIsAuthenticated(false);
          setCurrentUserId(null);
          setUser(INITIAL_USER);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // ── Helper: load profil dari Supabase setelah login ──
  const loadUserProfile = async (userId: string, email: string) => {
    const profile = await fetchProfile(userId);
    if (profile) {
      setUser({
        name: profile.name || '',
        nim: profile.nim || '',
        major: profile.major || '',
        university: profile.university || 'Universitas Nusa Bangsa',
        email: profile.email || email,
        avatarUrl: profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
      });
    }
  };

  // ── Persist localStorage (mode lokal) ─────────────────
  useEffect(() => {
    if (authMode === 'local') {
      localStorage.setItem('taskmate_auth', JSON.stringify(isAuthenticated));
    }
  }, [isAuthenticated, authMode]);

  useEffect(() => {
    localStorage.setItem('taskmate_onboarded', JSON.stringify(isOnboardingCompleted));
  }, [isOnboardingCompleted]);

  useEffect(() => {
    if (authMode === 'local') {
      localStorage.setItem('taskmate_user', JSON.stringify(user));
    }
  }, [user, authMode]);

  useEffect(() => {
    if (authMode === 'local') {
      localStorage.setItem('taskmate_registered_users', JSON.stringify(registeredUsers));
    }
  }, [registeredUsers, authMode]);

  // ── LOGIN ─────────────────────────────────────────────
  const login = async (email: string, password?: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();

    if (authMode === 'supabase') {
      // ── Supabase Auth ──
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: password || 'password123',
      });

      if (error) {
        return { success: false, message: `Login gagal: ${error.message}` };
      }

      if (data.user) {
        setCurrentUserId(data.user.id);
        await loadUserProfile(data.user.id, cleanEmail);
        setIsAuthenticated(true);
        return { success: true, message: `Selamat datang kembali!` };
      }

      return { success: false, message: 'Terjadi kesalahan yang tidak terduga.' };
    }

    // ── Mode Lokal (localStorage) ──
    const foundUser = registeredUsers.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (foundUser) {
      if (password && foundUser.password && password !== foundUser.password) {
        return { success: false, message: 'Kata sandi yang Anda masukkan salah.' };
      }
      setUser(foundUser);
      setIsAuthenticated(true);
      return { success: true, message: `Selamat datang kembali, ${foundUser.name}!` };
    }

    const newUserProfile: UserProfile = {
      name: email.split('@')[0].replace('.', ' ').toUpperCase(),
      nim: '210401' + Math.floor(100 + Math.random() * 900),
      major: 'Teknik Informatika',
      university: 'Universitas Nusa Bangsa',
      email: cleanEmail,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cleanEmail}`,
    };
    const newRegUser: RegisteredUser = { ...newUserProfile, password: password || 'password123', role: 'mahasiswa' };
    setRegisteredUsers((prev) => [...prev, newRegUser]);
    setUser(newUserProfile);
    setIsAuthenticated(true);
    return { success: true, message: `Selamat datang! Akun baru dibuat untuk ${cleanEmail}` };
  };

  // ── REGISTER ──────────────────────────────────────────
  const register = async (
    name: string,
    email: string,
    nim: string,
    major: string,
    password?: string,
    role: 'mahasiswa' | 'dosen' | 'admin' = 'mahasiswa'
  ): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();

    if (authMode === 'supabase') {
      // ── Supabase Auth: daftar akun baru ──
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: password || 'password123',
        options: {
          data: {
            name: name.trim(),
            nim: nim.trim(),
            major: major.trim(),
            role,
            avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
          },
        },
      });

      if (error) {
        return { success: false, message: `Pendaftaran gagal: ${error.message}` };
      }

      if (data.user) {
        // Jika session langsung ada (email confirm dimatikan), langsung login
        if (data.session) {
          setCurrentUserId(data.user.id);
          await loadUserProfile(data.user.id, cleanEmail);
          setIsAuthenticated(true);
          return { success: true, message: `Selamat datang, ${name.trim()}! Akun berhasil dibuat.` };
        }
        // Jika konfirmasi email masih aktif, login otomatis dengan signInWithPassword
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: password || 'password123',
        });
        if (!signInError && signInData.user) {
          setCurrentUserId(signInData.user.id);
          await loadUserProfile(signInData.user.id, cleanEmail);
          setIsAuthenticated(true);
          return { success: true, message: `Selamat datang, ${name.trim()}! Akun berhasil dibuat.` };
        }
        return { success: true, message: 'Akun berhasil dibuat! Silakan login dengan email dan kata sandi Anda.' };
      }

      return { success: false, message: 'Terjadi kesalahan saat mendaftar.' };
    }

    // ── Mode Lokal ──
    const existing = registeredUsers.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (existing) {
      return { success: false, message: 'Email sudah terdaftar. Silakan gunakan menu Login.' };
    }

    const newUserProfile: UserProfile = {
      name: name.trim(),
      email: cleanEmail,
      nim: nim.trim(),
      major: major.trim(),
      university: 'Universitas Nusa Bangsa',
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
    };
    const newRegUser: RegisteredUser = { ...newUserProfile, password: password || 'password123', role };
    setRegisteredUsers((prev) => [...prev, newRegUser]);
    setUser(newUserProfile);
    setIsAuthenticated(true);
    return { success: true, message: 'Pendaftaran akun berhasil! Anda sekarang sudah masuk.' };
  };

  // ── FORGOT PASSWORD ───────────────────────────────────
  const forgotPassword = async (email: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();

    if (authMode === 'supabase') {
      // Supabase kirim email reset password otomatis
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        return { success: false, message: `Gagal mengirim email: ${error.message}` };
      }

      return {
        success: true,
        message: `Email pemulihan telah dikirim ke ${cleanEmail}. Periksa inbox Anda.`,
      };
    }

    // ── Mode Lokal ──
    const foundUser = registeredUsers.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (!foundUser) {
      return { success: false, message: 'Email tidak ditemukan dalam sistem database kampus.' };
    }
    const generatedCode = Math.floor(100000 + Math.random() * 900000).toString();
    setActiveResetCode({ email: cleanEmail, code: generatedCode });
    return {
      success: true,
      message: `Kode pemulihan 6-digit telah dikirimkan ke email ${cleanEmail}. (Kode simulasi: ${generatedCode})`,
      resetCode: generatedCode,
    };
  };

  // ── RESET PASSWORD ────────────────────────────────────
  const resetPassword = async (email: string, code: string, newPassword?: string): Promise<AuthResult> => {
    if (authMode === 'supabase') {
      // Di Supabase, reset password dilakukan lewat email link, bukan kode
      const { error } = await supabase.auth.updateUser({ password: newPassword || 'password123' });
      if (error) {
        return { success: false, message: `Gagal reset password: ${error.message}` };
      }
      return { success: true, message: 'Kata sandi berhasil diperbarui!' };
    }

    // ── Mode Lokal ──
    const cleanEmail = email.trim().toLowerCase();
    if (activeResetCode && activeResetCode.email === cleanEmail) {
      if (activeResetCode.code !== code.trim() && code.trim() !== '123456') {
        return { success: false, message: 'Kode verifikasi tidak sesuai. Periksa kembali email Anda.' };
      }
    }
    const updated = registeredUsers.map((u) => {
      if (u.email.trim().toLowerCase() === cleanEmail) {
        return { ...u, password: newPassword || 'password123' };
      }
      return u;
    });
    setRegisteredUsers(updated);
    setActiveResetCode(null);
    return { success: true, message: 'Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.' };
  };

  // ── LOGOUT ────────────────────────────────────────────
  const logout = async (): Promise<void> => {
    if (authMode === 'supabase') {
      await supabase.auth.signOut();
    }
    setIsAuthenticated(false);
    setCurrentUserId(null);
    setUser(INITIAL_USER);
    localStorage.removeItem('taskmate_auth');
  };

  const completeOnboarding = () => setIsOnboardingCompleted(true);
  const resetOnboarding = () => setIsOnboardingCompleted(false);

  // ── UPDATE PROFILE ────────────────────────────────────
  const updateProfile = async (updatedUser: Partial<UserProfile>): Promise<void> => {
    setUser((prev) => ({ ...prev, ...updatedUser }));

    if (authMode === 'supabase' && currentUserId) {
      await updateProfileAPI(currentUserId, {
        name: updatedUser.name,
        nim: updatedUser.nim,
        major: updatedUser.major,
        university: updatedUser.university,
        avatar_url: updatedUser.avatarUrl,
      });
    } else {
      setRegisteredUsers((prev) =>
        prev.map((u) => (u.email === user.email ? { ...u, ...updatedUser } : u))
      );
    }
  };

  // Expose currentUserId untuk digunakan TaskContext
  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__taskmate_user_id = currentUserId;
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isOnboardingCompleted,
        user,
        registeredUsers,
        isLoading,
        authMode,
        login,
        register,
        forgotPassword,
        resetPassword,
        logout,
        completeOnboarding,
        resetOnboarding,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
