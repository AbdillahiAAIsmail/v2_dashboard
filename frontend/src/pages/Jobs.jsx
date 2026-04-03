import { useState, useEffect } from 'react';
import { fetchJobs, createJob, deleteJob } from '../api';
import JobCreateForm from './JobCreateForm';
import JobDetail from './JobDetail';

const statusStyles = {
  'Created': 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  'In Progress': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  'Completed': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  'Invoiced': 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  'Closed': 'bg-gray-500/10 text-gray-500 border-gray-600/20',
};

export default function Jobs({ onNavigate }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);

  const loadJobs = () => {
    fetchJobs().then((data) => { setJobs(data); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(loadJobs, []);

  if (showCreate) {
    return (
      <JobCreateForm
        onBack={() => setShowCreate(false)}
        onSave={async (data) => {
          await createJob(data);
          loadJobs();
          setShowCreate(false);
        }}
      />
    );
  }

  if (selectedJob) {
    return (
      <JobDetail
        job={selectedJob}
        onBack={() => { setSelectedJob(null); loadJobs(); }}
        onNavigate={onNavigate}
      />
    );
  }

  if (loading) return <div className="text-gray-500 text-sm text-center py-12">Loading jobs...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Jobs</h2>
          <p className="text-sm text-gray-500">{jobs.length} total jobs</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-medium rounded-lg transition-all cursor-pointer shadow-lg shadow-blue-600/20 active:scale-95"
        >
          + New Job
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No jobs yet</p>
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.98] cursor-pointer"
          >
            Create your first job
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="group relative cursor-pointer"
              onClick={() => setSelectedJob(job)}
            >
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-600/5 to-purple-600/5 rounded-xl blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative bg-gray-900/60 backdrop-blur-sm border border-white/5 rounded-xl p-4 hover:border-white/10 transition-all">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-semibold">#{job.id}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${statusStyles[job.status] || statusStyles['Created']}`}>{job.status}</span>
                    </div>
                    <p className="text-sm text-gray-300 mt-1">{job.client}{job.client_contact ? ` (${job.client_contact})` : ''}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-gray-300">{job.actual_m3 ? `~${job.expected_m3}/${job.actual_m3}` : job.expected_m3 ? `~${job.expected_m3}/–` : '–/–'}</p>
                    <p className="text-[10px] text-gray-500">m³ expected/actual</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-sm">
                  {job.site && (
                    <div>
                      <p className="text-gray-500 text-xs">Site</p>
                      <p className="text-gray-300 text-xs">{job.site}</p>
                    </div>
                  )}
                  {job.location && (
                    <div>
                      <p className="text-gray-500 text-xs">Location</p>
                      <p className="text-gray-300 text-xs">{job.location}</p>
                    </div>
                  )}
                  {(job.expected_start_date || job.actual_start_date) && (
                    <div>
                      <p className="text-gray-500 text-xs">Start Date (expected/actual)</p>
                      <p className="text-gray-300 text-xs">{job.actual_start_date ? `${job.expected_start_date || '–'}/${job.actual_start_date}` : `${job.expected_start_date}/–`}</p>
                    </div>
                  )}
                  {job.pumps?.length > 0 && (
                    <div>
                      <p className="text-gray-500 text-xs">Pumps</p>
                      <div className="flex gap-1 mt-0.5">
                        {job.pumps.map((p) => (
                          <span key={p} className="text-[10px] px-1.5 py-0.5 bg-white/5 border border-white/10 rounded text-gray-300">{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {job.suppliers?.length > 0 && (
                    <div>
                      <p className="text-gray-500 text-xs">Supplier{job.suppliers.length > 1 ? 's' : ''}</p>
                      <p className="text-gray-300 text-xs">{job.suppliers.map((s) => s.name).join(', ')}</p>
                    </div>
                  )}
                  {job.agent && (
                    <div>
                      <p className="text-gray-500 text-xs">Agent</p>
                      <p className="text-gray-300 text-xs">{job.agent}{job.agent_rate ? ` (${job.agent_rate} KSh/m³)` : ''}</p>
                    </div>
                  )}
                  {job.mobilization > 0 && (
                    <div>
                      <p className="text-gray-500 text-xs">Mobilization</p>
                      <p className="text-gray-300 text-xs">KSh {job.mobilization.toLocaleString()}</p>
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
