'use client';

import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAction } from '@/lib/queries';
import { useMe } from '@/lib/use-me';

export function AccountCard() {
  const { me } = useMe();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  const change = useAction(
    () => api('/users/me/password', { method: 'POST', body: { currentPassword: current, newPassword: next } }),
    {
      success: 'Password changed',
      onSuccess: () => {
        setCurrent('');
        setNext('');
        setConfirmPw('');
      },
    },
  );

  return (
    <Card className="max-w-xl">
      <CardHeader title="Change password" description={me ? `Signed in as ${me.email}` : undefined} icon={<KeyRound className="size-4.5" />} />
      <CardBody>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (next !== confirmPw) return void toast.error('New passwords do not match');
            change.mutate(undefined);
          }}
        >
          <Field label="Current password">
            <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <Field label="New password" hint="At least 8 characters with a letter and a number">
            <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
          </Field>
          <Button type="submit" loading={change.isPending} disabled={!current || !next}>
            Update password
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
