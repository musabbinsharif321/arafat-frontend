'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import { api, AuthUserData } from '@/lib/api';

export type UserRole = 'developer' | 'admin' | 'manager' | 'viewer' | 'customer' | 'engineer';

export interface AuthContextType {
  user: AuthUserData | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  role: UserRole;
  isDeveloper: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isViewer: boolean;
  isCustomer: boolean;
  isEngineer: boolean;
  isPortalUser: boolean;
  canEditInvoice: boolean;
  canDeleteInvoice: boolean;
  canCreateInvoice: boolean;
  canApproveInvoice: boolean;
  canModifyData: boolean;
  login: (usernameOrPhone: string, password?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'dokan_auth_token';
const USER_KEY = 'dokan_auth_user';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUserData | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // Hydrate from sessionStorage (cleared automatically when tab/browser/app is closed)
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Clear any old persistent localStorage tokens so sessions never survive browser/app close
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);

        const savedToken = sessionStorage.getItem(TOKEN_KEY);
        const savedUser = sessionStorage.getItem(USER_KEY);
        if (savedToken && savedUser) {
          let cachedUserObj: AuthUserData | null = null;
          try {
            cachedUserObj = JSON.parse(savedUser);
          } catch {
            cachedUserObj = null;
          }

          if (cachedUserObj) {
            setToken(savedToken);
            setUser(cachedUserObj);
            setIsInitialized(true);
          }

          // Verify with backend in background without blocking initial page render
          try {
            const verifyPromise = api.auth.me();
            const timeoutPromise = new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('AUTH_TIMEOUT')), 8000)
            );

            const freshUser = await Promise.race([verifyPromise, timeoutPromise]);
            if (freshUser) {
              setToken(savedToken);
              setUser(freshUser);
              sessionStorage.setItem(USER_KEY, JSON.stringify(freshUser));
            }
          } catch (e: any) {
            // If token invalid, clear state (route guard effect will redirect to /login)
            if (e?.message?.includes('Invalid token') || e?.message?.includes('401')) {
              setToken(null);
              setUser(null);
              sessionStorage.removeItem(TOKEN_KEY);
              sessionStorage.removeItem(USER_KEY);
            } else if (!cachedUserObj) {
              setToken(null);
              setUser(null);
            }
          }
        } else {
          setToken(null);
          setUser(null);
        }
      } catch (e) {
        console.error('Error reading auth from sessionStorage:', e);
        setToken(null);
        setUser(null);
      } finally {
        setIsInitialized(true);
      }
    };

    initAuth();
  }, []);

  // Listen for unauthorized 401 events dispatched from API calls
  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      if (pathname !== '/login') {
        router.replace('/login');
      }
    };

    window.addEventListener('dokan:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('dokan:unauthorized', handleUnauthorized);
  }, [pathname, router]);

  // Route Protection: Redirect to /login if unauthenticated, or lock portal users into /portal
  useEffect(() => {
    if (!isInitialized) return;

    const userIsPortal = !!user && (user.role === 'customer' || user.role === 'engineer');

    if (!user && pathname !== '/login') {
      router.replace('/login');
    } else if (userIsPortal) {
      if (!pathname.startsWith('/portal')) {
        router.replace('/portal');
      }
    } else if (user && (pathname === '/login' || pathname.startsWith('/portal'))) {
      router.replace('/');
    }
  }, [isInitialized, user, pathname, router]);

  const login = async (usernameOrPhone: string, password = ''): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await api.auth.login(usernameOrPhone, password);
      if (res && res.token && res.user) {
        setToken(res.token);
        setUser(res.user);
        sessionStorage.setItem(TOKEN_KEY, res.token);
        sessionStorage.setItem(USER_KEY, JSON.stringify(res.user));
        return true;
      }
      return false;
    } catch (err: any) {
      console.error('Login error:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await api.auth.logout().catch(() => {});
    } finally {
      setToken(null);
      setUser(null);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      setIsLoading(false);
      router.push('/login');
    }
  };

  const refreshUser = async () => {
    try {
      const userData = await api.auth.me();
      if (userData) {
        setUser(userData);
        sessionStorage.setItem(USER_KEY, JSON.stringify(userData));
      }
    } catch (e) {
      console.warn('Failed to refresh user:', e);
    }
  };

  // Determine computed role
  const rawRole = (user?.role as string) || (user?.is_superuser ? 'developer' : 'admin');
  const role: UserRole =
    rawRole === 'developer' ||
    rawRole === 'admin' ||
    rawRole === 'manager' ||
    rawRole === 'viewer' ||
    rawRole === 'customer' ||
    rawRole === 'engineer'
      ? rawRole
      : 'viewer';
  const isDeveloper = role === 'developer' || !!user?.is_superuser;
  const isAdmin = role === 'admin' || isDeveloper;
  const isManager = role === 'manager';
  const isCustomer = role === 'customer';
  const isEngineer = role === 'engineer';
  const isPortalUser = isCustomer || isEngineer;
  const isViewer = (role === 'viewer' || isPortalUser) && !isAdmin && !isManager && !isDeveloper;

  // Specific Permission Rules:
  // 1. Developer (সর্বোচ্চ অ্যাক্সেস): Full access, can edit and delete invoices.
  // 2. Admin (অ্যাডমিন): Full control, can create and edit invoices, manage customers/suppliers/products/expenses/settings, but CANNOT delete invoices.
  // 3. Manager (ম্যানেজার): Same operational control as Admin, except in Settings they can only access Profile & Biometric Lock.
  // 4. Viewer / Portal: View-only (portal users are restricted to /portal).
  const canEditInvoice = isAdmin || isManager || isDeveloper;
  const canDeleteInvoice = isDeveloper;
  const canCreateInvoice = isAdmin || isManager || isDeveloper;
  const canApproveInvoice = isAdmin || isManager || isDeveloper;
  const canModifyData = isAdmin || isManager || isDeveloper;

  const isProtected = pathname !== '/login';
  const shouldShowLoader = !isInitialized || (isProtected && !user);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading: isLoading || !isInitialized,
        role,
        isDeveloper,
        isAdmin,
        isManager,
        isViewer,
        isCustomer,
        isEngineer,
        isPortalUser,
        canEditInvoice,
        canDeleteInvoice,
        canCreateInvoice,
        canApproveInvoice,
        canModifyData,
        login,
        logout,
        refreshUser,
      }}
    >
      {shouldShowLoader && isProtected ? (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf8f5]">
          <div className="flex flex-col items-center gap-4 p-6 text-center animate-in fade-in duration-200">
            <div className="relative w-16 h-14 flex items-center justify-center">
              <Image src="/logo.png" alt="মেসার্স দেলোয়ার এন্ড ব্রাদার্স" width={64} height={48} className="object-contain drop-shadow-xs" priority />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-4 h-4 border-2 border-[#b88e2d] border-t-transparent rounded-full animate-spin"></div>
              <span className="text-sm font-semibold text-[#6b583e] font-bengali">
                লোড হচ্ছে...
              </span>
            </div>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
