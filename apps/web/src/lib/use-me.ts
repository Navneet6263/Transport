'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Me } from './types';

export function useMe() {
  const query = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('/auth/me'),
    staleTime: 5 * 60_000,
  });
  return { ...query, me: query.data, isAdmin: query.data?.role === 'ADMIN' };
}
