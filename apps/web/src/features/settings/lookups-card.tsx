'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAction, useLoadTypes, useMaterials } from '@/lib/queries';

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 py-1 pl-3 pr-1 text-sm">
      {label}
      <button onClick={onRemove} className="-my-1.5 grid size-7 place-items-center rounded-full text-ink-soft hover:bg-black/10 hover:text-ink" aria-label={`Remove ${label}`}>
        <X className="size-3.5" />
      </button>
    </span>
  );
}

export function LookupsCard() {
  const { data: loadTypes } = useLoadTypes();
  const { data: materials } = useMaterials();
  const [name, setName] = useState('');

  const add = useAction((n: string) => api('/lookups/load-types', { method: 'POST', body: { name: n } }), {
    success: 'Load type added',
    invalidate: [['load-types']],
    onSuccess: () => setName(''),
  });
  const removeLoad = useAction((id: string) => api(`/lookups/load-types/${id}`, { method: 'DELETE' }), { invalidate: [['load-types']] });
  const removeMaterial = useAction((id: string) => api(`/lookups/materials/${id}`, { method: 'DELETE' }), { invalidate: [['materials']] });

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title="Type of load" description="Options in the consignment form dropdown. New ones typed on the form are added here too." />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {loadTypes?.map((l) => (
              <Chip key={l.id} label={l.name} onRemove={() => removeLoad.mutate(l.id)} />
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) add.mutate(name.trim());
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 32 Feet MXL" />
            <Button type="submit" variant="secondary" loading={add.isPending} icon={<Plus className="size-4" />}>
              Add
            </Button>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Type of material" description="Remembered automatically when someone types a new one. Remove typos here." />
        <CardBody>
          {materials?.length ? (
            <div className="flex flex-wrap gap-2">
              {materials.map((m) => (
                <Chip key={m.id} label={m.name} onRemove={() => removeMaterial.mutate(m.id)} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-soft">No materials yet – they appear here as consignments are added.</p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
