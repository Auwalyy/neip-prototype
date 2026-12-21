'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Download, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { fmtBytes } from '@/lib/format';
import { uploadSchema, type UploadValues } from '@/lib/validation';
import type { DatasetDetail } from '@/types/api';

const DEMO_PROVENANCE = 'SYNTHETIC — fictional values generated for software testing. Not official statistics.';

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="mt-1 text-xs text-alert-700">{message}</p> : null;
}

export function UploadForm() {
  const router = useRouter();
  const { canWrite } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const { register, handleSubmit, control, watch, setValue, formState: { errors, isSubmitting } } = useForm<UploadValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      datasetType: 'STATE_INDICATORS',
      provenanceClass: 'DEMO',
      geographicLevel: 'State',
      provenance: DEMO_PROVENANCE,
      source: '',
      reportingYear: '',
      description: '',
      methodology: '',
    },
  });
  const file = watch('file');
  const datasetType = watch('datasetType');

  if (!canWrite) {
    return <p className="text-sm text-muted">Your role is read-only. Ask an administrator to upload datasets.</p>;
  }

  const onSubmit = async (values: UploadValues) => {
    setServerError(null);
    const body = new FormData();
    body.append('file', values.file as File);
    for (const [k, v] of Object.entries(values)) if (k !== 'file' && v !== undefined && v !== '') body.append(k, String(v));
    try {
      const res = await apiFetch<DatasetDetail>('/admin/datasets/upload', { method: 'POST', body });
      router.push(`/admin/datasets/${res.data.id}?uploaded=1`);
    } catch (err) {
      setServerError(err instanceof ApiRequestError ? err.message : 'Upload failed. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upload dataset"
        description="Files are validated on the server before anything is imported. You will see a preview and a full validation report, then confirm the import."
        actions={
          <a className="btn btn-secondary" href={`/api/v1/admin/datasets/template?type=${datasetType}`}>
            <Download className="h-4 w-4" aria-hidden /> CSV template
          </a>
        }
      />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="1. File">
          <Controller
            control={control}
            name="file"
            render={({ field }) => (
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) setValue('file', f, { shouldValidate: true });
                }}
                className={`rounded-[5px] border-2 border-dashed p-6 text-center ${dragging ? 'border-navy-600 bg-navy-50' : errors.file ? 'border-alert-600' : 'border-line-strong'}`}
              >
                <UploadCloud className="mx-auto h-7 w-7 text-subtle" aria-hidden />
                <p className="mt-2 text-sm text-ink">Drag an .xlsx or .csv file here, or</p>
                <label htmlFor="file" className="btn btn-secondary mt-2 cursor-pointer">Choose file</label>
                <input
                  id="file"
                  type="file"
                  accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  className="sr-only"
                  aria-invalid={!!errors.file}
                  aria-describedby="file-help file-error"
                  onChange={(e) => field.onChange(e.target.files?.[0])}
                />
                <p id="file-help" className="mt-2 text-xs text-muted">Maximum 10 MB. For workbooks, the matching worksheet is detected automatically and can be changed after upload.</p>
              </div>
            )}
          />
          <FieldError id="file-error" message={errors.file?.message as string | undefined} />
          {file instanceof File && (
            <div className="mt-3 flex items-center gap-3 rounded-[5px] border border-line bg-canvas px-3 py-2.5" aria-live="polite">
              <FileSpreadsheet className="h-5 w-5 shrink-0 text-energy-700" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink" data-testid="selected-file-name">{file.name}</p>
                <p className="text-xs text-muted" data-testid="selected-file-size">{fmtBytes(file.size)} · {file.name.toLowerCase().endsWith('.csv') ? 'CSV' : 'Excel workbook'}</p>
              </div>
            </div>
          )}

          <fieldset className="mt-5">
            <legend className="field-label">Dataset type</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { v: 'STATE_INDICATORS', t: 'State indicators', d: 'One row per state per reporting year' },
                { v: 'ENERGY_PROJECTS', t: 'Energy projects', d: 'One row per project with coordinates' },
              ].map((o) => (
                <label key={o.v} className="flex cursor-pointer gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-navy-600 has-[:checked]:bg-navy-50">
                  <input type="radio" value={o.v} className="mt-1 accent-[#0b1f3a]" {...register('datasetType')} />
                  <span><span className="block text-sm font-medium">{o.t}</span><span className="text-xs text-muted">{o.d}</span></span>
                </label>
              ))}
            </div>
            <FieldError id="type-error" message={errors.datasetType?.message} />
          </fieldset>
        </Panel>

        <Panel title="2. Provenance and metadata" description="Recorded with the dataset and shown wherever its data appears.">
          <div className="space-y-4">
            <fieldset>
              <legend className="field-label">Provenance classification</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-amber-600 has-[:checked]:bg-amber-50">
                  <input type="radio" value="DEMO" className="mt-1" {...register('provenanceClass')} />
                  <span><span className="block text-sm font-medium">Demonstration / synthetic</span><span className="text-xs text-muted">Displayed with the demo-data warning</span></span>
                </label>
                <label className="flex cursor-pointer gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-energy-600 has-[:checked]:bg-energy-50">
                  <input type="radio" value="VERIFIED" className="mt-1" {...register('provenanceClass')} />
                  <span><span className="block text-sm font-medium">Verified</span><span className="text-xs text-muted">Sourced and checked data. Rows labelled synthetic are rejected.</span></span>
                </label>
              </div>
            </fieldset>
            <div>
              <label htmlFor="source" className="field-label">Source <span className="text-alert-700">*</span></label>
              <input id="source" className="field" placeholder="e.g. NEIP developer assessment workbook" aria-invalid={!!errors.source} aria-describedby="source-error" {...register('source')} />
              <FieldError id="source-error" message={errors.source?.message} />
            </div>
            <div>
              <label htmlFor="provenance" className="field-label">Provenance statement <span className="text-alert-700">*</span></label>
              <textarea id="provenance" rows={2} className="field" aria-invalid={!!errors.provenance} aria-describedby="provenance-error" {...register('provenance')} />
              <FieldError id="provenance-error" message={errors.provenance?.message} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reportingYear" className="field-label">Reporting year</label>
                <input id="reportingYear" inputMode="numeric" className="field" placeholder="e.g. 2025" aria-invalid={!!errors.reportingYear} aria-describedby="year-error" {...register('reportingYear')} />
                <FieldError id="year-error" message={errors.reportingYear?.message} />
              </div>
              <div>
                <label htmlFor="geographicLevel" className="field-label">Geographic level <span className="text-alert-700">*</span></label>
                <input id="geographicLevel" className="field" aria-invalid={!!errors.geographicLevel} aria-describedby="geo-error" {...register('geographicLevel')} />
                <FieldError id="geo-error" message={errors.geographicLevel?.message} />
              </div>
            </div>
            <div>
              <label htmlFor="description" className="field-label">Description</label>
              <textarea id="description" rows={2} className="field" {...register('description')} />
            </div>
            <div>
              <label htmlFor="methodology" className="field-label">Methodology</label>
              <textarea id="methodology" rows={3} className="field" placeholder="How the data was collected and processed" {...register('methodology')} />
            </div>
          </div>
        </Panel>

        <div className="xl:col-span-2">
          {serverError && <p role="alert" className="mb-3 rounded-[5px] border border-alert-100 bg-alert-50 px-3 py-2 text-sm text-alert-700">{serverError}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              <UploadCloud className="h-4 w-4" aria-hidden /> {isSubmitting ? 'Uploading and validating…' : 'Upload and validate'}
            </button>
            <p className="text-xs text-muted">Nothing is imported at this step.</p>
          </div>
        </div>
      </form>
    </div>
  );
}
