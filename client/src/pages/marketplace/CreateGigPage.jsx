import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../api/axios';

const CreateGigPage = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Web Development',
    requiredSkills: 'React, Node.js, MongoDB',
    experienceLevel: 'intermediate',
    budgetMin: 5000,
    budgetMax: 15000,
    budgetType: 'fixed',
    city: 'Bengaluru',
    remoteAllowed: true,
    deadline: '',
  });
  const [milestones, setMilestones] = useState([
    { title: 'UI & Architecture', description: 'Initial design and setup', amount: 5000 },
  ]);
  const [files, setFiles] = useState([]);

  const addMilestone = () => {
    setMilestones([...milestones, { title: '', description: '', amount: 2500 }]);
  };

  const updateMilestone = (idx, field, value) => {
    const next = [...milestones];
    next[idx][field] = value;
    setMilestones(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/gigs', {
        title: form.title,
        description: form.description,
        category: form.category,
        requiredSkills: form.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        experienceLevel: form.experienceLevel,
        budget: {
          min: Number(form.budgetMin),
          max: Number(form.budgetMax),
          type: form.budgetType,
          currency: 'INR',
        },
        milestones: milestones
          .filter((m) => m.title.trim())
          .map((m) => ({ ...m, amount: Number(m.amount) })),
        location: {
          city: form.city,
          country: 'India',
          remoteAllowed: form.remoteAllowed,
        },
        deadline: form.deadline || undefined,
      });

      if (files.length > 0) {
        const fd = new FormData();
        for (const f of files) fd.append('documents', f);
        await api.post(`/gigs/${data.gig._id}/documents`, fd);
      }

      toast.success('Gig posted! Submitted for admin approval.');
      navigate('/dashboard/my-gigs');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create gig');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <form onSubmit={handleSubmit} className="card space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Post a New Gig</h1>
          <p className="mt-1 text-sm text-slate-500">
            Define milestones, required skills, and local preferences.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Gig Title</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Build Hyperlocal Grocery Storefront in React"
            className="input-field"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
          <textarea
            rows={4}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe project deliverables, timeline, and expectations..."
            className="input-field"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input-field"
            >
              <option>Web Development</option>
              <option>Mobile Apps</option>
              <option>UI/UX Design</option>
              <option>AI & Data Science</option>
              <option>Digital Marketing</option>
              <option>Video & Content</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Experience</label>
            <select
              value={form.experienceLevel}
              onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
              className="input-field"
            >
              <option value="entry">Entry</option>
              <option value="intermediate">Intermediate</option>
              <option value="expert">Expert</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Required Skills (comma-separated)
          </label>
          <input
            type="text"
            value={form.requiredSkills}
            onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
            className="input-field"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Min Budget (₹)</label>
            <input
              type="number"
              required
              value={form.budgetMin}
              onChange={(e) => setForm({ ...form, budgetMin: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Max Budget (₹)</label>
            <input
              type="number"
              required
              value={form.budgetMax}
              onChange={(e) => setForm({ ...form, budgetMax: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Deadline</label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Milestones</h2>
            <button type="button" onClick={addMilestone} className="btn-secondary !py-1 text-xs">
              <Plus className="h-3.5 w-3.5" /> Add Milestone
            </button>
          </div>
          <div className="space-y-2">
            {milestones.map((m, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-7">
                <input
                  type="text"
                  placeholder="Milestone title"
                  value={m.title}
                  onChange={(e) => updateMilestone(idx, 'title', e.target.value)}
                  className="input-field sm:col-span-3"
                />
                <input
                  type="text"
                  placeholder="Description"
                  value={m.description}
                  onChange={(e) => updateMilestone(idx, 'description', e.target.value)}
                  className="input-field sm:col-span-2"
                />
                <input
                  type="number"
                  placeholder="₹"
                  value={m.amount}
                  onChange={(e) => updateMilestone(idx, 'amount', e.target.value)}
                  className="input-field sm:col-span-1"
                />
                <button
                  type="button"
                  onClick={() => setMilestones(milestones.filter((_, i) => i !== idx))}
                  className="flex items-center justify-center text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Attach Brief / Specification Docs (optional)
          </label>
          <input
            type="file"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
            className="text-xs text-slate-600"
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? 'Publishing...' : 'Publish Gig'}
        </button>
      </form>
    </div>
  );
};

export default CreateGigPage;
