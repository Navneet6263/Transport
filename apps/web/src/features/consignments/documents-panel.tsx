'use client';

import { FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { Select } from '@/components/ui/input';
import { api, fileUrl } from '@/lib/api';
import { fileSize, fmtDate } from '@/lib/format';
import { DOCUMENT_TYPES } from '@/lib/labels';
import { useAction } from '@/lib/queries';
import type { DocumentInfo, DocumentType } from '@/lib/types';

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';
const MAX_MB = 10;

interface Props {
  consignmentId: string;
  documents: DocumentInfo[];
  /** False when the LR is on an approved / pending invoice. Uploading stays open – PODs often arrive late. */
  canDelete?: boolean;
  compact?: boolean;
}

export function DocumentsPanel({ consignmentId, documents, canDelete = true, compact }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();
  const [type, setType] = useState<DocumentType>('POD');
  const invalidate = [['consignment', consignmentId], ['consignments'], ['invoice'], ['dashboard']];

  const upload = useAction(
    (file: File) => {
      const body = new FormData();
      body.append('file', file);
      return api(`/consignments/${consignmentId}/documents`, { method: 'POST', body, query: { type } });
    },
    { success: `${DOCUMENT_TYPES[type]} uploaded`, invalidate },
  );
  const remove = useAction((id: string) => api(`/documents/${id}`, { method: 'DELETE' }), { success: 'Document removed', invalidate });

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) return void toast.error(`File is larger than ${MAX_MB} MB`);
    upload.mutate(file);
  }

  const list = (
    <ul className="divide-y divide-line">
      {documents.map((d) => (
        <li key={d.id} className="flex items-center gap-3 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-zinc-100 text-ink-soft">
            {d.mimeType.startsWith('image/') ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
          </span>
          <a href={fileUrl(`/documents/${d.id}/file`)} target="_blank" rel="noreferrer" className="min-w-0 flex-1 hover:text-brand-600">
            <span className="block truncate text-sm font-medium">{DOCUMENT_TYPES[d.type]}</span>
            <span className="block truncate text-xs text-ink-soft">
              {d.originalName} · {fileSize(d.size)} · {fmtDate(d.createdAt)}
            </span>
          </a>
          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remove document"
              onClick={async () => {
                if (await confirm({ title: 'Remove this document?', confirmLabel: 'Remove', tone: 'danger' })) remove.mutate(d.id);
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );

  const uploader = (
    // Container query: side-by-side only when the panel itself is wide enough, not the screen.
    <div className="@container">
      <div className="flex flex-col gap-2 @sm:flex-row">
        <Select value={type} onChange={(e) => setType(e.target.value as DocumentType)} aria-label="Document type" wrapperClassName="@sm:flex-1">
          {(Object.keys(DOCUMENT_TYPES) as DocumentType[]).map((t) => (
            <option key={t} value={t}>
              {DOCUMENT_TYPES[t]}
            </option>
          ))}
        </Select>
        <Button variant="secondary" className="@sm:shrink-0" onClick={() => input.current?.click()} loading={upload.isPending} icon={<Upload className="size-4" />}>
          Upload file
        </Button>
        {/* Accepting images lets phones offer "Take photo" for a POD straight from the camera. */}
        <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={onPick} />
      </div>
    </div>
  );

  if (compact) {
    return (
      <div className="space-y-2">
        {documents.length > 0 && list}
        {uploader}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Documents"
        description="POD, mail copy, loading / unloading slip and others. PDF or image, up to 10 MB."
        icon={<Paperclip className="size-4.5" />}
      />
      <CardBody className="space-y-3">
        {documents.length ? list : <p className="text-sm text-ink-soft">No documents uploaded yet.</p>}
        {uploader}
      </CardBody>
    </Card>
  );
}
