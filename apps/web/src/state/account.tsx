import type { CustomerAccount } from '@bryball/core';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';

type Status = 'checking' | 'in' | 'out';

interface AccountState {
  status: Status;
  customer: CustomerAccount | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; phone: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  setCustomer: (c: CustomerAccount) => void;
}

const Ctx = createContext<AccountState | null>(null);

/** Sesión del cliente (cookie HttpOnly del servidor; aquí solo guardamos sus datos públicos). */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerAccount | null>(null);
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    api.account
      .me()
      .then((c) => {
        setCustomer(c);
        setStatus('in');
      })
      .catch(() => setStatus('out'));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const c = await api.account.login(email, password);
    setCustomer(c);
    setStatus('in');
  }, []);

  const register = useCallback(async (data: { name: string; email: string; phone: string; password: string }) => {
    const c = await api.account.register(data);
    setCustomer(c);
    setStatus('in');
  }, []);

  const logout = useCallback(async () => {
    await api.account.logout().catch(() => undefined);
    setCustomer(null);
    setStatus('out');
  }, []);

  const value = useMemo<AccountState>(
    () => ({ status, customer, login, register, logout, setCustomer: (c) => setCustomer(c) }),
    [status, customer, login, register, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount(): AccountState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAccount debe usarse dentro de AccountProvider');
  return v;
}
