'use client';

import { PenLine, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { api, fileUrl } from '@/lib/api';
import { useAction } from '@/lib/queries';
import type { Settings } from '@/lib/types';

type Asset = 'logo' | 'signature';

function AssetSlot({ asset, present, version }: { asset: Asset; present: boolean; version: string }) {
  const input = useRef<HTMLInputElement>(null);
  const label = asset === 'logo' ? 'Company logo' : 'Digital signature';

  const upload = useAction(
    (file: File) => {
      const body = new FormData();
      body.append('file', file);
      return api(`/settings/assets/${asset}`, { method: 'PUT', body });
    },
    { success: `${label} updated`, invalidate: [['settings']] },
  );
  const remove = useAction(() => api(`/settings/assets/${asset}`, { method: 'DELETE' }), { success: `${label} removed`, invalidate: [['settings']] });

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{label}</p>
        {present && (
          <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={() => remove.mutate(undefined)}>
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
      <div className="grid h-28 place-items-center rounded-xl bg-[repeating-conic-gradient(#f4f4f5_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
        {present ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${fileUrl(`/settings/assets/${asset}`)}?v=${encodeURIComponent(version)}`} alt={label} className="max-h-24 max-w-[80%] object-contain" />
        ) : asset === 'logo' ? (
          // Nothing uploaded → invoices use the original SRL Logistics logo bundled with the app.
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/brand/srl-logo.png" alt="Built-in SRL Logistics logo" className="max-h-24 max-w-[80%] object-contain" />
        ) : (
          <PenLine className="size-6 text-ink-soft" />
        )}
      </div>
      <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => input.current?.click()}>
        {present ? 'Replace' : 'Upload'} PNG / JPG
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 2 * 1024 * 1024) return void toast.error('Please use an image under 2 MB');
          upload.mutate(file);
        }}
      />
    </div>
  );
}

export function BrandingCard({ settings }: { settings: Settings }) {
  return (
    <Card>
      <CardHeader
        title="Logo & digital signature"
        description="The signature is added to an invoice only after an admin approves it. Use a PNG with a transparent background for best results."
      />
      <CardBody>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AssetSlot asset="logo" present={settings.hasLogo} version={settings.updatedAt} />
          <AssetSlot asset="signature" present={settings.hasSignature} version={settings.updatedAt} />
        </div>
      </CardBody>
    </Card>
  );
}
