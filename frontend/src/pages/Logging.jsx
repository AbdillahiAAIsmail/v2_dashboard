import { useState, useEffect } from 'react';
import { fetchJobs } from '../api';
import LoggingDetail from './LoggingDetail';

const statusStyles = {
  'Created': 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  'In Progress': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};

export default function Logging({ navigationTarget, onNavigationHandled, onNavigate }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);
  const [initialDayNumber, setInitialDayNumber] = useState(null);

  const load = () => {
    fetchJobs().then((data) => {
      setJobs(data.filter((j) => j.status === 'Created' || j.status === 'In Progress'));
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(load, []);

  useEffect(() => {
    if (navigationTarget) {
      setSelectedJob({ id: navigationTarget.jobId });
      setInitialDayNumber(navigationTarget.dayNumber || null);
      onNavigationHandled();
    }
  }, [navigationTarget]);

  if (selectedJob) {
    return <LoggingDetail job={selectedJob} onBack={() => { setSelectedJob(null); setInitialDayNumber(null); load(); }} initialDayNumber={initialDayNumber} onNavigate={onNavigate} />;
  }

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading jobs...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Daily Logging</h2>
        <p className="text-sm text-gray-500">{jobs.length} active job{jobs.length !== 1 ? 's' : ''}</p>
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">No active jobs to log</p>
          <p className="text-xs text-gray-600 mt-1">Create a job in the Jobs tab first</p>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div key={job.id} className="group relative cursor-pointer" onClick={() => setSelectedJob(job)}>
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-600/5 to-purple-600/5 rounded-xl blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 hover:border-white/10 transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-semibold">#{job.id}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${statusStyles[job.status] || statusStyles['Created']}`}>{job.status}</span>
                    </div>
                    <p className="text-sm text-gray-300 mt-1">{job.client}{job.site ? ` — ${job.site}` : ''}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-gray-300">{job.actual_m3 || 0}<span className="text-gray-600 text-sm font-normal">/{job.expected_m3 || '–'}</span></p>
                    <p className="text-[10px] text-gray-500">m³ actual/expected</p>
                  </div>
                </div>
                <div className="flex gap-4 mt-2 text-xs">
                  {job.pumps?.length > 0 && (
                    <div className="flex items-center gap-1">
                      <span className="text-gray-500">Pumps:</span>
                      <div className="flex gap-1">
                        {job.pumps.map((p) => (
                          <span key={p} className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded text-gray-300 text-[10px]">{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {job.suppliers?.length > 0 && (
                    <div>
                      <span className="text-gray-500">Suppliers: </span>
                      <span className="text-gray-300">{job.suppliers.map((s) => s.name).join(', ')}</span>
                    </div>
                  )}
                  {job.location && (
                    <div>
                      <span className="text-gray-500">Location: </span>
                      <span className="text-gray-300">{job.location}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
