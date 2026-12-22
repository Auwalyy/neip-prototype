'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { loginSchema, type LoginValues } from '@/lib/validation';
import { LogoMark } from '@/components/brand/Logo';

/** Only allow same-site relative redirects after login. */
function safeNext(next: string | null) {
  return next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await apiFetch('/auth/login', { method: 'POST', json: values });
      router.replace(safeNext(params.get('next')));
    } catch (err) {
      setServerError(err instanceof ApiRequestError ? err.message : 'Sign-in failed. Please try again.');
    }
  };

  const notice = params.get('expired') ? 'Your session expired. Please sign in again.' : params.get('signedOut') ? 'You have been signed out.' : null;

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 text-center">
        <LogoMark size={48} className="mx-auto mb-2" />
        <p className="text-sm font-semibold tracking-wide text-navy-900">NEIP</p>
        <h1 className="mt-1 text-xl font-semibold text-ink">Administrator sign-in</h1>
        <p className="mt-1 text-[0.8125rem] text-muted">Dataset management for authorised staff.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-[5px] border border-line bg-surface p-6">
        {notice && <p role="status" className="rounded-[3px] bg-navy-50 px-3 py-2 text-[0.8125rem] text-navy-800">{notice}</p>}
        {serverError && <p role="alert" className="rounded-[3px] bg-alert-50 px-3 py-2 text-[0.8125rem] text-alert-700">{serverError}</p>}
        <div>
          <label htmlFor="email" className="field-label">Email address</label>
          <input id="email" type="email" autoComplete="username" className="field" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} {...register('email')} />
          {errors.email && <p id="email-error" className="mt-1 text-xs text-alert-700">{errors.email.message}</p>}
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" type="password" autoComplete="current-password" className="field" aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} {...register('password')} />
          {errors.password && <p id="password-error" className="mt-1 text-xs text-alert-700">{errors.password.message}</p>}
        </div>
        <button type="submit" className="btn btn-primary w-full" disabled={isSubmitting}>
          <Lock className="h-4 w-4" aria-hidden /> {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="text-center text-xs text-muted">Accounts are created by a system administrator. There is no self-registration.</p>
      </form>
      <p className="mt-4 text-center text-[0.8125rem]"><Link href="/" className="text-navy-600 hover:underline">← Back to the public dashboard</Link></p>
    </div>
  );
}
