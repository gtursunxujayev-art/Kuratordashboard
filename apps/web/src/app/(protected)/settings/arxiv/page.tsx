'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/contexts/auth-context';

// Archived oqimlar (CourseRun.isHidden). Archiving keeps all data — it only removes the
// oqim from the Kurs oqimlari list and from the dashboard/filters. Admins can restore.
export default function OqimArxivPage() {
  const { isAdmin, isManager, isLoading } = useAuth();
  const router = useRouter();
  const utils = trpc.useContext();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoading && !isManager) router.replace('/dashboard');
  }, [isLoading, isManager, router]);

  const { data: courseRuns, isLoading: runsLoading } = trpc.settings.listCourseRuns.useQuery(undefined, {
    enabled: isManager,
  });
  const archivedRuns = (courseRuns ?? []).filter((run) => run.isHidden);

  const restoreMutation = trpc.settings.setCourseRunHidden.useMutation({
    onSuccess: async () => {
      await utils.settings.listCourseRuns.invalidate();
      await utils.dashboard.courseRuns.invalidate();
      setError('');
      setMessage('Oqim arxivdan chiqarildi.');
    },
    onError: (err) => {
      setMessage('');
      setError(err.message);
    },
  });

  if (!isLoading && !isManager) return null;

  return (
    <div className="nn-page">
      <section className="nn-hero settings-hero">
        <h1>Oqimlar arxivi</h1>
      </section>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/settings?tab=courseRuns"
            className="px-4 py-2 border border-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-50"
          >
            ← Kurs oqimlari
          </Link>
          <p className="text-sm text-gray-500">Arxivda: {archivedRuns.length}</p>
        </div>

        {message && <p className="text-sm text-green-600">{message}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {runsLoading ? (
          <div className="text-gray-500 text-sm">Yuklanmoqda...</div>
        ) : archivedRuns.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 text-sm">
            Arxivda oqim yo&apos;q
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Nomi</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Kurs</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Boshlanish</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Tugash</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">O&apos;quvchi</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {archivedRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{run.name}</td>
                    <td className="px-4 py-3 text-gray-600">{run.course.name}</td>
                    <td className="px-4 py-3 text-gray-600">{new Date(run.startDate).toLocaleDateString('uz-UZ')}</td>
                    <td className="px-4 py-3 text-gray-600">{new Date(run.endDate).toLocaleDateString('uz-UZ')}</td>
                    <td className="px-4 py-3 text-gray-600">{run.studentCount ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => restoreMutation.mutate({ courseRunId: run.id, isHidden: false })}
                          disabled={restoreMutation.isLoading}
                          className="text-blue-600 text-xs hover:underline disabled:opacity-50"
                        >
                          Arxivdan chiqarish
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
