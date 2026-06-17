'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, User } from '../lib/api';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('streambox_user');
    const token = localStorage.getItem('streambox_token');

    if (savedUser && token) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {}
      // Verify token freshness
      api.getMe()
        .then((res) => {
          setUser(res.user);
          localStorage.setItem('streambox_user', JSON.stringify(res.user));
        })
        .catch(() => {
          api.clearToken();
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    api.clearToken();
    setUser(null);
    window.location.href = '/';
  }, []);

  return { user, loading, logout, isAuthenticated: !!user };
}
