'use client';

import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/page-header';

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      title="Something went wrong"
      description={error.message || 'Please try again.'}
      action={
        <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={reset}>
          Try again
        </Button>
      }
    />
  );
}
