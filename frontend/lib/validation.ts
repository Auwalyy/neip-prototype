import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginValues = z.infer<typeof loginSchema>;

const currentYear = new Date().getFullYear();

export const uploadSchema = z.object({
  file: z
    .custom<File | undefined>((v) => v instanceof File, 'Choose a file to upload')
    .refine((f) => !f || /\.(xlsx|csv)$/i.test(f.name), 'Only .xlsx and .csv files are accepted')
    .refine((f) => !f || f.size <= MAX_UPLOAD_BYTES, 'The file must be 10 MB or smaller')
    .refine((f) => !f || f.size > 0, 'The file is empty'),
  datasetType: z.enum(['STATE_INDICATORS', 'ENERGY_PROJECTS'], { message: 'Choose the dataset type' }),
  provenanceClass: z.enum(['DEMO', 'VERIFIED'], { message: 'Choose a provenance classification' }),
  source: z.string().trim().min(2, 'Describe where the data comes from').max(300),
  provenance: z.string().trim().min(2, 'Add a provenance statement').max(1000),
  geographicLevel: z.string().trim().min(2, 'Enter the geographic level').max(80),
  reportingYear: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d{4}$/.test(v) && Number(v) >= 1990 && Number(v) <= currentYear + 1), `Enter a year between 1990 and ${currentYear + 1}, or leave blank`),
  description: z.string().trim().max(1000).optional(),
  methodology: z.string().trim().max(2000).optional(),
});
export type UploadValues = z.infer<typeof uploadSchema>;
