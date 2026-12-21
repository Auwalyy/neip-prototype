'use client';

import { ErrorBlock } from '@/components/shared/StateMessage';

export default function PublicError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorBlock message="Something went wrong while displaying this page." onRetry={reset} />;
}
