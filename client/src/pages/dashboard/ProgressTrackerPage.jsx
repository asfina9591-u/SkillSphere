import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CheckSquare, Square, Plus, BellRing, FileUp } from 'lucide-react';
import api from '../../api/axios';
import { Spinner } from '../../components/common/UI';

const ProgressTrackerPage = () => {
  const { gigId } = useParams();
  const queryClient = useQueryClient();

  const [newTask, setNewTask] = useState('');
  const [logForm, setLogForm] = useState({ summary: '', hoursSpent: 2 });
  const [files, setFiles] = useState([]);

  const { data, isLoading } = useQuery({
    queryKey: ['gig-progress', gigId],
    queryFn: async () => (await api.get(`/progress/gig/${gigId}`)).data,
  });

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    try {
      await api.post(`/progress/gig/${gigId}/tasks`, { title: newTask });
      setNewTask('');
      queryClient.invalidateQueries(['gig-progress', gigId]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add task');
    }
  };

  const handleToggleTask = async (taskId) => {
    try {
      await api.patch(`/progress/gig/${gigId}/tasks/${taskId}`);
      queryClient.invalidateQueries(['gig-progress', gigId]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    }
  };

  const handleAddLog = async (e) => {
    e.preventDefault();
    if (!logForm.summary.trim()) return;
    try {
      const fd = new FormData();
      fd.append('summary', logForm.summary);
      fd.append('hoursSpent', logForm.hoursSpent);
      for (const f of files) fd.append('files', f);

      await api.post(`/progress/gig/${gigId}/logs`, fd);
      toast.success('Progress log posted!');
      setLogForm({ summary: '', hoursSpent: 2 });
      setFiles([]);
      queryClient.invalidateQueries(['gig-progress', gigId]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post progress log');
    }
  };

  const handleReminder = async () => {
    try {
      await api.post(`/progress/gig/${gigId}/remind`);
      toast.success('Deadline reminder sent!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reminder');
    }
  };

  if (isLoading) return <Spinner text="Loading progress tracker..." />;
  const { progress, gig } = data || {};
  if (!progress) return null;

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{gig?.title} — Progress Tracker</h1>
          <p className="text-xs text-slate-500">
            Deadline:{' '}
            {progress.nextDeadline
              ? new Date(progress.nextDeadline).toDateString()
              : 'Flexible'}
          </p>
        </div>
        <button type="button" onClick={handleReminder} className="btn-secondary !py-1.5 text-xs">
          <BellRing className="h-4 w-4 text-amber-500" /> Send Deadline Reminder
        </button>
      </div>

      <div className="card">
        <div className="mb-2 flex items-center justify-between text-sm font-bold">
          <span>Overall Task Completion</span>
          <span className="text-indigo-600">{progress.completionPercentage}%</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progress.completionPercentage}%` }}
          />
        </div>

        <div className="mt-5 space-y-2">
          {progress.tasks.map((task) => (
            <button
              key={task._id}
              type="button"
              onClick={() => handleToggleTask(task._id)}
              className="flex w-full items-center gap-3 rounded-lg border border-slate-200 p-3 text-left text-sm transition hover:bg-slate-50"
            >
              {task.completed ? (
                <CheckSquare className="h-5 w-5 text-emerald-600" />
              ) : (
                <Square className="h-5 w-5 text-slate-400" />
              )}
              <span className={task.completed ? 'line-through text-slate-400' : 'text-slate-800'}>
                {task.title}
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={handleAddTask} className="mt-4 flex gap-2">
          <input
            type="text"
            placeholder="Add new deliverable task..."
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            className="input-field flex-1"
          />
          <button type="submit" className="btn-secondary">
            <Plus className="h-4 w-4" /> Add Task
          </button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleAddLog} className="card space-y-3">
          <h2 className="text-base font-bold text-slate-900">Post Progress Log</h2>
          <textarea
            rows={3}
            required
            placeholder="What did you complete today?"
            value={logForm.summary}
            onChange={(e) => setLogForm({ ...logForm, summary: e.target.value })}
            className="input-field"
          />
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              min={0}
              step="0.5"
              value={logForm.hoursSpent}
              onChange={(e) => setLogForm({ ...logForm, hoursSpent: e.target.value })}
              className="input-field max-w-[130px]"
              placeholder="Hours"
            />
            <label className="btn-secondary cursor-pointer !py-2 text-xs">
              <FileUp className="h-4 w-4" /> Attach Files ({files.length})
              <input
                type="file"
                multiple
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="hidden"
              />
            </label>
          </div>
          <button type="submit" className="btn-primary w-full">
            Publish Progress Update
          </button>
        </form>

        <div className="card space-y-3">
          <h2 className="text-base font-bold text-slate-900">Activity Timeline</h2>
          {progress.logs.length === 0 ? (
            <p className="text-sm text-slate-500">No progress logs posted yet.</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {progress.logs.map((log) => (
                <div key={log._id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <strong>{log.author?.name || 'Member'}</strong>
                    <span>
                      {log.hoursSpent}h • {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{log.summary}</p>
                  {log.attachments?.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-2">
                      {log.attachments.map((att, idx) => (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-indigo-600 underline"
                        >
                          📎 {att.name}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProgressTrackerPage;
