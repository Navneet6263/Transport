'use client';

import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from './api';
import type { Customer, LookupItem, Settings, Transporter } from './types';

export function useCustomers(activeOnly = false) {
  return useQuery({
    queryKey: ['customers', { activeOnly }],
    queryFn: () => api<Customer[]>('/customers', { query: { activeOnly: activeOnly || undefined } }),
  });
}

export function useTransporters(activeOnly = false) {
  return useQuery({
    queryKey: ['transporters', { activeOnly }],
    queryFn: () => api<Transporter[]>('/transporters', { query: { activeOnly: activeOnly || undefined } }),
  });
}

export function useLoadTypes() {
  return useQuery({ queryKey: ['load-types'], queryFn: () => api<LookupItem[]>('/lookups/load-types'), staleTime: 5 * 60_000 });
}

export function useMaterials() {
  return useQuery({ queryKey: ['materials'], queryFn: () => api<LookupItem[]>('/lookups/materials'), staleTime: 60_000 });
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings'), staleTime: 5 * 60_000 });
}

/**
 * Mutation with the usual extras: success toast, error toast, and cache invalidation.
 * `invalidate` lists query-key prefixes to refetch afterwards.
 */
export function useAction<TVars, TResult = unknown>(
  fn: (vars: TVars) => Promise<TResult>,
  opts: { success?: string | ((r: TResult) => string); invalidate?: QueryKey[]; onSuccess?: (r: TResult) => void } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result) => {
      await Promise.all((opts.invalidate ?? []).map((key) => qc.invalidateQueries({ queryKey: key })));
      if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(result) : opts.success);
      opts.onSuccess?.(result);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Something went wrong'),
  });
}
