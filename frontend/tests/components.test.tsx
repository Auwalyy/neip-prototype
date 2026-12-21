import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { MapLegend } from '@/components/maps/MapLegend';
import { SegmentedControl } from '@/components/shared/SegmentedControl';
import { colorFor, NO_DATA_FILL, SEQUENTIAL } from '@/lib/metrics';
import { buildQuery } from '@/lib/api';
import { fmtKw, fmtPct, MISSING } from '@/lib/format';
import { uploadSchema } from '@/lib/validation';

const nav = vi.hoisted(() => ({ pathname: '/', replace: vi.fn(), push: vi.fn(), params: new URLSearchParams() }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  useSearchParams: () => nav.params,
}));
vi.mock('@/context/DataContext', () => ({
  usePlatformData: () => ({ meta: { reportingYears: [2025, 2024], containsDemoData: true, datasets: [{ id: 1 }], lastUpdated: null }, year: 2025, setYear: vi.fn(), metaLoading: false }),
}));

describe('formatting and classification', () => {
  it('renders missing values as a dash, never zero', () => {
    expect(fmtPct(null)).toBe(MISSING);
    expect(fmtPct(0)).toBe('0%');
    expect(fmtKw(1500)).toBe('1.5 MW');
  });
  it('maps values to fixed 20-point classes and missing to the no-data fill', () => {
    expect(colorFor(0)).toBe(SEQUENTIAL[0]);
    expect(colorFor(59.9)).toBe(SEQUENTIAL[2]);
    expect(colorFor(100)).toBe(SEQUENTIAL[4]);
    expect(colorFor(null)).toBe(NO_DATA_FILL);
  });
  it('builds query strings without empty parameters', () => {
    expect(buildQuery({ year: 2025, search: '', stateIds: [1, 2], regionId: undefined })).toBe('?year=2025&stateIds=1%2C2');
  });
});

describe('map legend', () => {
  it('describes the selected indicator and counts missing states', () => {
    const { rerender } = render(<MapLegend metric="electricityAccessPct" missingCount={0} />);
    expect(screen.getByRole('figure', { name: /Electricity access/ })).toBeInTheDocument();
    rerender(<MapLegend metric="cleanCookingAccessPct" missingCount={2} />);
    expect(screen.getByRole('figure', { name: /Clean cooking access/ })).toBeInTheDocument();
    expect(screen.getByText('No data (2)')).toBeInTheDocument();
    expect(screen.getByText('80–100%')).toBeInTheDocument();
  });
});

describe('metric switcher', () => {
  it('is a radio group that reports the chosen metric', async () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="Map indicator" value="a" onChange={onChange} options={[{ value: 'a', label: 'Electricity access' }, { value: 'b', label: 'Grid supply reliability' }]} />);
    expect(screen.getByRole('radio', { name: 'Electricity access' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('radio', { name: 'Grid supply reliability' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('chart frame states', () => {
  const base = { title: 'Test chart', chart: <div>CHART</div>, table: <table><tbody><tr><td>TABLE</td></tr></tbody></table> };
  it('shows a loading state', () => {
    render(<ChartFrame {...base} loading />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('CHART')).not.toBeInTheDocument();
  });
  it('shows an error with retry', async () => {
    const retry = vi.fn();
    render(<ChartFrame {...base} error="Service unavailable" onRetry={retry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Service unavailable');
    await userEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(retry).toHaveBeenCalled();
  });
  it('shows an empty state', () => {
    render(<ChartFrame {...base} empty emptyMessage="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
  it('switches between chart and table views', async () => {
    render(<ChartFrame {...base} />);
    expect(screen.getByText('CHART')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Table' }));
    expect(screen.getByText('TABLE')).toBeInTheDocument();
  });
});

describe('main navigation', () => {
  it('lists the public sections, marks the current page, and excludes admin', async () => {
    nav.pathname = '/analytics';
    const { SiteHeader } = await import('@/components/layout/SiteHeader');
    render(<SiteHeader />);
    const main = screen.getByRole('navigation', { name: 'Main' });
    for (const label of ['Overview', 'State Intelligence', 'Energy Projects', 'Analytics', 'About & Methodology']) {
      expect(main).toHaveTextContent(label);
    }
    expect(screen.getAllByRole('link', { name: 'Analytics' })[0]).toHaveAttribute('aria-current', 'page');
    expect(main).not.toHaveTextContent(/admin/i);
    expect(screen.getByLabelText('Reporting year')).toHaveValue('2025');
  });
  it('opens the mobile menu', async () => {
    const { SiteHeader } = await import('@/components/layout/SiteHeader');
    render(<SiteHeader />);
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('navigation', { name: 'Mobile' })).toBeInTheDocument();
  });
  it('always shows the demo-data notice while demo data is loaded', async () => {
    const { DemoDataBanner } = await import('@/components/layout/DemoDataBanner');
    render(<DemoDataBanner />);
    expect(screen.getByRole('note')).toHaveTextContent('DEMO DATA — NOT OFFICIAL STATISTICS');
  });
});

describe('upload validation schema', () => {
  const valid = { datasetType: 'STATE_INDICATORS', provenanceClass: 'DEMO', source: 'Test', provenance: 'Synthetic', geographicLevel: 'State', reportingYear: '2025' };
  const file = (name: string, size = 10) => new File(['x'.repeat(size)], name);
  it('accepts xlsx and csv', () => {
    expect(uploadSchema.safeParse({ ...valid, file: file('a.xlsx') }).success).toBe(true);
    expect(uploadSchema.safeParse({ ...valid, file: file('a.CSV') }).success).toBe(true);
  });
  it('rejects other types, empty files, bad years and missing metadata', () => {
    expect(uploadSchema.safeParse({ ...valid, file: file('a.xls') }).success).toBe(false);
    expect(uploadSchema.safeParse({ ...valid, file: file('a.csv', 0) }).success).toBe(false);
    expect(uploadSchema.safeParse({ ...valid, file: file('a.csv'), reportingYear: '25' }).success).toBe(false);
    expect(uploadSchema.safeParse({ ...valid, file: file('a.csv'), source: '' }).success).toBe(false);
    expect(uploadSchema.safeParse({ ...valid }).success).toBe(false);
  });
});

describe('login form', () => {
  it('validates inputs before calling the API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { LoginForm } = await import('@/components/admin/LoginForm');
    render(<LoginForm />);
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('shows the server error for rejected credentials', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: { code: 'INVALID_CREDENTIALS', message: 'The email address or password is incorrect.' } }), { status: 401 }));
    const { LoginForm } = await import('@/components/admin/LoginForm');
    render(<LoginForm />);
    fireEvent.input(screen.getByLabelText('Email address'), { target: { value: 'a@b.co' } });
    fireEvent.input(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('incorrect'));
  });
});
