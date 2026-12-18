'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, ShieldCheck, UserCog } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import { useAction } from '@/lib/queries';
import type { Role, UserRow } from '@/lib/types';

interface Draft {
  name: string;
  email: string;
  password: string;
  role: Role;
  isActive: boolean;
}

const ROLE_HELP: Record<Role, string> = {
  ADMIN: 'Everything, incl. approving & signing invoices, settings, users, deleting and the profit report.',
  MANAGER: 'Day-to-day work: consignments, invoices (sent for approval), documents, payments and reports.',
};

export function UsersCard() {
  const { data: users } = useQuery({ queryKey: ['users'], queryFn: () => api<UserRow[]>('/users') });
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const [d, setD] = useState<Draft>({ name: '', email: '', password: '', role: 'MANAGER', isActive: true });

  function open(u: UserRow | 'new') {
    setEditing(u);
    setD(u === 'new' ? { name: '', email: '', password: '', role: 'MANAGER', isActive: true } : { ...u, password: '' });
  }

  const save = useAction(
    () => {
      const body: Partial<Draft> = { name: d.name, email: d.email, role: d.role };
      if (d.password) body.password = d.password;
      if (editing === 'new') return api('/users', { method: 'POST', body });
      return api(`/users/${(editing as UserRow).id}`, { method: 'PATCH', body: { ...body, isActive: d.isActive } });
    },
    { success: 'User saved', invalidate: [['users']], onSuccess: () => setEditing(null) },
  );

  return (
    <Card>
      <CardHeader
        title="Users & roles"
        description="Admin approves and signs invoices. Manager prepares them."
        icon={<UserCog className="size-4.5" />}
        action={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => open('new')}>
            Add user
          </Button>
        }
      />
      <ul className="mt-4 divide-y divide-line border-t border-line">
        {users?.map((u) => (
          <li key={u.id}>
            <button onClick={() => open(u)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-zinc-50 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-sm font-semibold">{u.name[0]?.toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{u.name}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {u.email} · since {fmtDate(u.createdAt)}
                </span>
              </span>
              {!u.isActive && <Badge>Disabled</Badge>}
              <Badge tone={u.role === 'ADMIN' ? 'blue' : 'neutral'}>{u.role === 'ADMIN' ? 'Admin' : 'Manager'}</Badge>
            </button>
          </li>
        ))}
      </ul>

      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add user' : 'Edit user'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={() => save.mutate(undefined)}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label="Name" required>
            <Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </Field>
          <Field label="Email (used to sign in)" required>
            <Input type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} />
          </Field>
          <Field
            label={editing === 'new' ? 'Password' : 'New password'}
            required={editing === 'new'}
            hint={editing === 'new' ? 'At least 8 characters with a letter and a number' : 'Leave empty to keep the current password'}
          >
            <Input type="password" autoComplete="new-password" value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} />
          </Field>
          <Field label="Role" hint={ROLE_HELP[d.role]}>
            <Select value={d.role} onChange={(e) => setD({ ...d, role: e.target.value as Role })}>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </Select>
          </Field>
          {editing !== 'new' && (
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" className="size-4 accent-brand-600" checked={d.isActive} onChange={(e) => setD({ ...d, isActive: e.target.checked })} />
              Account active (uncheck to block sign-in)
            </label>
          )}
          {d.role === 'ADMIN' && (
            <p className="flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-xs text-brand-700">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" /> Admins can approve invoices with the company signature.
            </p>
          )}
        </div>
      </Dialog>
    </Card>
  );
}
