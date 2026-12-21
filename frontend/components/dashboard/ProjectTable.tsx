import Link from 'next/link';
import { Badge } from '@/components/shared/Badge';
import { fmtKw, fmtNumber } from '@/lib/format';
import { STATUS_COLORS } from '@/lib/metrics';
import type { Project } from '@/types/api';

export function StatusLabel({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[status] ?? '#8792a2' }} aria-hidden />
      {status}
    </span>
  );
}

/** Compact project listing used on the overview and state profile pages. */
export function ProjectTable({ projects, showState = true }: { projects: Project[]; showState?: boolean }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Project</th>
            {showState && <th scope="col">State</th>}
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col" className="r">Capacity</th>
            <th scope="col" className="r">Beneficiaries</th>
            <th scope="col" className="r">Year</th>
          </tr>
        </thead>
        <tbody>
          {projects.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={`/projects/${p.projectId}`} className="font-medium text-navy-600 hover:underline">{p.projectId}</Link>
                <div className="text-xs text-muted">{p.projectName}</div>
              </td>
              {showState && <td>{p.state.name}</td>}
              <td>{p.projectType}</td>
              <td><StatusLabel status={p.status} /></td>
              <td className="r">{fmtKw(p.capacityKw)}</td>
              <td className="r">{fmtNumber(p.beneficiariesEstimate)}</td>
              <td className="r">{p.commissioningYear ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {projects.some((p) => p.provenanceClass === 'DEMO') && (
        <p className="mt-2 text-xs text-muted"><Badge tone="amber">DEMO</Badge> These are fictional demonstration project records.</p>
      )}
    </div>
  );
}
