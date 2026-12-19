'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { API_URL, api, getToken, setToken } from '../lib/api';
import AuthView from '../components/AuthView';
import AppShell from '../components/AppShell';

const AppContext = createContext(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function AppProvider({ children }) {
  const pathname = usePathname();
  const isPublicExplore = pathname === '/explore';
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [properties, setProperties] = useState([]);
  const [requests, setRequests] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [units, setUnits] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [invoices, setInvoices] = useState([]);
  const [staffPayouts, setStaffPayouts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [loadError, setLoadError] = useState('');
  const hasLoadedRef = useRef(false);

  const fetchAll = useCallback(async () => {
    if (!user?.id) return;
    const role = (user.role || '').toLowerCase();
    if (role === 'super_admin') {
      hasLoadedRef.current = true;
      setLoadingData(false);
      return;
    }
    if (!hasLoadedRef.current) {
      setLoadingData(true);
    }
    try {
      setLoadError('');
      const canAssign = role === 'owner' || role === 'staff';
      const isOwner = role === 'owner';

      const [
        dashRes,
        propsRes,
        maintRes,
        amenRes,
        unitsRes,
        staffRes,
        tenantsRes,
        notifRes,
        invRes,
        payoutsRes,
        analyticsRes,
      ] = await Promise.all([
        api.getDashboard(),
        api.getProperties ? api.getProperties().catch(() => []) : Promise.resolve([]),
        api.getMaintenance(),
        api.getAmenities(),
        api.getUnits().catch(() => []),
        canAssign ? api.getStaff().catch(() => []) : Promise.resolve([]),
        isOwner ? api.getTenants().catch(() => []) : Promise.resolve([]),
        api.getNotifications().catch(() => ({ notifications: [], unreadCount: 0 })),
        api.getInvoices().catch(() => []),
        canAssign ? api.getStaffPayouts().catch(() => []) : Promise.resolve([]),
        canAssign ? api.getAnalytics().catch(() => null) : Promise.resolve(null),
      ]);

      setDashboard(dashRes);
      setProperties(Array.isArray(propsRes) ? propsRes : []);
      setRequests(Array.isArray(maintRes) ? maintRes : []);
      setAmenities(Array.isArray(amenRes) ? amenRes : []);
      setUnits(Array.isArray(unitsRes) ? unitsRes : []);
      setStaffList(Array.isArray(staffRes) ? staffRes : []);
      setTenants(Array.isArray(tenantsRes) ? tenantsRes : []);
      setNotifications(
        Array.isArray(notifRes?.notifications) ? notifRes.notifications : []
      );
      setUnreadCount(Number(notifRes?.unreadCount) || 0);
      setInvoices(Array.isArray(invRes) ? invRes : []);
      setStaffPayouts(Array.isArray(payoutsRes) ? payoutsRes : []);
      setAnalytics(analyticsRes);
      hasLoadedRef.current = true;
    } catch (err) {
      if (err.status === 401) {
        setToken(null);
        setUser(null);
      } else {
        setLoadError(err.message || 'Failed to load workspace data');
      }
    } finally {
      setLoadingData(false);
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    let active = true;
    async function initAuth() {
      const token = getToken();
      if (!token) {
        if (active) {
          setUser(null);
          setCheckingAuth(false);
        }
        return;
      }
      try {
        const res = await api.getMe();
        if (active) setUser(res?.user || res);
      } catch {
        setToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    initAuth();
    return () => {
      active = false;
    };
  }, [isPublicExplore]);

  const fetchAllRef = useRef(fetchAll);
  useEffect(() => {
    fetchAllRef.current = fetchAll;
  }, [fetchAll]);

  useEffect(() => {
    if (!user?.id || isPublicExplore) return;
    hasLoadedRef.current = false;
    fetchAllRef.current();
  }, [user?.id, isPublicExplore]);

  useEffect(() => {
    if (!user?.id || isPublicExplore) {
      setSseConnected(false);
      return;
    }
    const token = getToken();
    if (!token) {
      setSseConnected(false);
      return;
    }
    const es = new EventSource(`${API_URL}/api/events?token=${encodeURIComponent(token)}`);
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    const handleRealtimeEvent = () => {
      fetchAllRef.current();
    };

    const events = [
      'maintenance:created',
      'maintenance:updated',
      'booking:created',
      'booking:updated',
      'amenity:updated',
      'notification:created',
      'payment:updated',
    ];
    events.forEach((ev) => es.addEventListener(ev, handleRealtimeEvent));

    return () => {
      events.forEach((ev) => es.removeEventListener(ev, handleRealtimeEvent));
      es.close();
      setSseConnected(false);
    };
  }, [user?.id]);

  const handleLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    setDashboard(null);
    setProperties([]);
    setRequests([]);
    setAmenities([]);
    setUnits([]);
    setStaffList([]);
    setTenants([]);
    setNotifications([]);
    setUnreadCount(0);
    setInvoices([]);
    setStaffPayouts([]);
    setAnalytics(null);
  }, []);

  const handleMarkRead = useCallback(async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // ignore transient errors
    }
  }, []);

  const handleMarkAllRead = useCallback(async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore transient errors
    }
  }, []);

  const derivedProperties = useMemo(() => {
    if (properties.length > 0) return properties;
    const map = new Map();
    amenities.forEach((a) => {
      if (a.property_id) {
        map.set(a.property_id, {
          id: a.property_id,
          name: a.property_name || 'Sunset Residences',
        });
      }
    });
    units.forEach((u) => {
      if (u.property_id && !map.has(u.property_id)) {
        map.set(u.property_id, {
          id: u.property_id,
          name: u.property_name || `Property #${u.property_id}`,
        });
      }
    });
    return Array.from(map.values());
  }, [properties, amenities, units]);

  const value = {
    user,
    setUser,
    loadingData,
    dashboard,
    properties: derivedProperties,
    requests,
    amenities,
    units,
    staffList,
    tenants,
    notifications,
    unreadCount,
    invoices,
    staffPayouts,
    analytics,
    sseConnected,
    loadError,
    refresh: fetchAll,
    logout: handleLogout,
    markRead: handleMarkRead,
    markAllRead: handleMarkAllRead,
  };

  if (isPublicExplore) {
    return (
      <AppContext.Provider value={value}>
        {children}
      </AppContext.Provider>
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F0FDFA]">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-700 animate-pulse" />
          Loading PropFlow workspace...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthSuccess={(u) => setUser(u)} />;
  }

  return (
    <AppContext.Provider value={value}>
      <AppShell>{children}</AppShell>
    </AppContext.Provider>
  );
}
