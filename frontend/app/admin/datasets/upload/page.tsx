import type { Metadata } from 'next';
import { UploadForm } from '@/components/admin/UploadForm';

export const metadata: Metadata = { title: 'Upload dataset' };

export default function UploadPage() {
  return <UploadForm />;
}
