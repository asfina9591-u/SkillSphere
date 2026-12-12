import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  Award,
  Briefcase,
  FileText,
  BadgeCheck,
} from 'lucide-react';
import api from '../../api/axios';
import { fetchCurrentUser, updateProfile, updateUser } from '../../store/authSlice';
import { Badge, Spinner } from '../../components/common/UI';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const ProfileSettingsPage = () => {
  const { user, profile, loading } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    title: '',
    bio: '',
    yearsOfExperience: 0,
    city: '',
    state: '',
    country: 'India',
    lng: 77.5946,
    lat: 12.9716,
    hourlyRate: 500,
    milestoneMin: 2000,
    isAvailable: true,
    timezone: 'Asia/Kolkata',
    companyName: '',
    industry: '',
    website: '',
  });

  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState({ name: '', level: 'intermediate', years: 1 });
  const [certifications, setCertifications] = useState([]);
  const [newCert, setNewCert] = useState({ name: '', issuer: '', year: 2025, credentialUrl: '' });
  const [experience, setExperience] = useState([]);
  const [newExp, setNewExp] = useState({
    role: '',
    company: '',
    startDate: '',
    endDate: 'Present',
    description: '',
  });
  const [weeklySlots, setWeeklySlots] = useState([]);

  const [portfolioItem, setPortfolioItem] = useState({
    title: '',
    description: '',
    projectUrl: '',
    tags: '',
  });
  const [portfolioFile, setPortfolioFile] = useState(null);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'freelancer' && profile) {
      setForm({
        name: user.name || '',
        title: profile.title || '',
        bio: profile.bio || '',
        yearsOfExperience: profile.yearsOfExperience || 0,
        city: profile.location?.city || '',
        state: profile.location?.state || '',
        country: profile.location?.country || 'India',
        lng: profile.location?.geo?.coordinates?.[0] ?? 77.5946,
        lat: profile.location?.geo?.coordinates?.[1] ?? 12.9716,
        hourlyRate: profile.pricing?.hourlyRate || 500,
        milestoneMin: profile.pricing?.milestoneMin || 2000,
        isAvailable: profile.availability?.isAvailable ?? true,
        timezone: profile.availability?.timezone || 'Asia/Kolkata',
        companyName: '',
        industry: '',
        website: '',
      });
      setSkills(profile.skills || []);
      setCertifications(profile.certifications || []);
      setExperience(profile.experience || []);
      setWeeklySlots(profile.availability?.weeklySlots || []);
    } else if (user.role === 'client' && profile) {
      setForm((prev) => ({
        ...prev,
        name: user.name || '',
        bio: profile.bio || '',
        city: profile.location?.city || '',
        state: profile.location?.state || '',
        country: profile.location?.country || 'India',
        companyName: profile.companyName || '',
        industry: profile.industry || '',
        website: profile.website || '',
      }));
    }
  }, [user, profile]);

  if (loading) return <Spinner />;

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const { data } = await api.put('/auth/me/avatar', fd);
      dispatch(updateUser({ avatar: data.avatar }));
      toast.success('Avatar updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Avatar upload failed');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (user.role === 'freelancer') {
        const { data } = await api.put('/profiles/freelancer/me', {
          name: form.name,
          title: form.title,
          bio: form.bio,
          yearsOfExperience: Number(form.yearsOfExperience),
          location: {
            city: form.city,
            state: form.state,
            country: form.country,
            coordinates: [Number(form.lng), Number(form.lat)],
          },
          skills,
          certifications,
          experience,
          availability: {
            isAvailable: form.isAvailable,
            timezone: form.timezone,
            weeklySlots,
          },
          pricing: {
            hourlyRate: Number(form.hourlyRate),
            milestoneMin: Number(form.milestoneMin),
            currency: 'INR',
          },
        });
        dispatch(updateProfile(data.freelancer));
        dispatch(updateUser({ name: form.name }));
        toast.success('Freelancer profile saved');
      } else if (user.role === 'client') {
        const { data } = await api.put('/profiles/client/me', {
          name: form.name,
          companyName: form.companyName,
          industry: form.industry,
          bio: form.bio,
          website: form.website,
          location: { city: form.city, state: form.state, country: form.country },
        });
        dispatch(updateProfile(data.client));
        dispatch(updateUser({ name: form.name }));
        toast.success('Client profile saved');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkill = () => {
    if (!newSkill.name.trim()) return;
    setSkills([...skills, { ...newSkill, years: Number(newSkill.years) }]);
    setNewSkill({ name: '', level: 'intermediate', years: 1 });
  };

  const handleAddCert = () => {
    if (!newCert.name.trim() || !newCert.issuer.trim()) return;
    setCertifications([...certifications, { ...newCert, year: Number(newCert.year) }]);
    setNewCert({ name: '', issuer: '', year: 2025, credentialUrl: '' });
  };

  const handleAddExp = () => {
    if (!newExp.role.trim() || !newExp.company.trim()) return;
    setExperience([...experience, newExp]);
    setNewExp({ role: '', company: '', startDate: '', endDate: 'Present', description: '' });
  };

  const handleAddPortfolio = async (e) => {
    e.preventDefault();
    if (!portfolioItem.title.trim()) return;
    const fd = new FormData();
    fd.append('title', portfolioItem.title);
    fd.append('description', portfolioItem.description);
    fd.append('projectUrl', portfolioItem.projectUrl);
    fd.append('tags', portfolioItem.tags);
    if (portfolioFile) fd.append('image', portfolioFile);
    try {
      await api.post('/profiles/freelancer/portfolio', fd);
      await dispatch(fetchCurrentUser());
      setPortfolioItem({ title: '', description: '', projectUrl: '', tags: '' });
      setPortfolioFile(null);
      toast.success('Portfolio project added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add portfolio item');
    }
  };

  const handleDeletePortfolio = async (itemId) => {
    try {
      await api.delete(`/profiles/freelancer/portfolio/${itemId}`);
      await dispatch(fetchCurrentUser());
      toast.success('Portfolio item removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('resume', file);
    try {
      await api.post('/profiles/freelancer/resume', fd);
      await dispatch(fetchCurrentUser());
      toast.success('Resume uploaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Resume upload failed');
    }
  };

  const handleRequestVerification = async () => {
    try {
      const { data } = await api.post('/profiles/freelancer/verification', {
        notes: 'Requesting verified local specialist badge',
      });
      toast.success(data.message);
      await dispatch(fetchCurrentUser());
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification request failed');
    }
  };

  const toggleDaySlot = (dayIndex) => {
    const exists = weeklySlots.some((s) => s.dayOfWeek === dayIndex);
    if (exists) {
      setWeeklySlots(weeklySlots.filter((s) => s.dayOfWeek !== dayIndex));
    } else {
      setWeeklySlots([...weeklySlots, { dayOfWeek: dayIndex, startTime: '09:00', endTime: '17:00' }]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={
              user?.avatar ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'U')}&background=4f46e5&color=fff`
            }
            alt={user?.name}
            className="h-16 w-16 rounded-full object-cover ring-2 ring-indigo-100"
          />
          <div>
            <h1 className="text-xl font-bold text-slate-900">{user?.name}</h1>
            <p className="text-sm text-slate-500">{user?.email}</p>
            {user?.role === 'freelancer' && (
              <div className="mt-1 flex items-center gap-2">
                <Badge variant={profile?.verificationBadge ? 'emerald' : 'slate'}>
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {profile?.verificationStatus || 'unverified'}
                </Badge>
                {profile?.verificationStatus === 'unverified' && (
                  <button
                    type="button"
                    onClick={handleRequestVerification}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Request Verification Badge
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <label className="btn-secondary cursor-pointer">
          <Upload className="h-4 w-4" /> Update Avatar
          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
        </label>
      </div>

      <form onSubmit={handleSaveProfile} className="card space-y-5">
        <h2 className="text-lg font-bold text-slate-900">Profile Details</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Full Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
            />
          </div>

          {user?.role === 'freelancer' ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Professional Title
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="input-field"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Company Name</label>
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="input-field"
              />
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Bio / Summary</label>
          <textarea
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="input-field"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">State</label>
            <input
              type="text"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Country</label>
            <input
              type="text"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        {user?.role === 'client' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Industry</label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Website</label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
        )}

        {user?.role === 'freelancer' && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Hourly Rate (INR)
                </label>
                <input
                  type="number"
                  value={form.hourlyRate}
                  onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Min Milestone (INR)
                </label>
                <input
                  type="number"
                  value={form.milestoneMin}
                  onChange={(e) => setForm({ ...form, milestoneMin: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  value={form.yearsOfExperience}
                  onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-bold text-slate-900">Skills & Proficiency</h3>
              <div className="mb-3 flex flex-wrap gap-2">
                {skills.map((s, idx) => (
                  <span
                    key={`${s.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
                  >
                    {s.name} ({s.level}, {s.years}y)
                    <button
                      type="button"
                      onClick={() => setSkills(skills.filter((_, i) => i !== idx))}
                      className="text-indigo-500 hover:text-rose-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Skill (e.g. React)"
                  value={newSkill.name}
                  onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                  className="input-field max-w-[180px]"
                />
                <select
                  value={newSkill.level}
                  onChange={(e) => setNewSkill({ ...newSkill, level: e.target.value })}
                  className="input-field max-w-[150px]"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="expert">Expert</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={newSkill.years}
                  onChange={(e) => setNewSkill({ ...newSkill, years: e.target.value })}
                  className="input-field max-w-[90px]"
                />
                <button type="button" onClick={handleAddSkill} className="btn-secondary">
                  <Plus className="h-4 w-4" /> Add
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Award className="h-4 w-4 text-indigo-600" /> Certifications
              </h3>
              <div className="mb-3 space-y-2">
                {certifications.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span>
                      <strong>{c.name}</strong> — {c.issuer} ({c.year})
                    </span>
                    <button
                      type="button"
                      onClick={() => setCertifications(certifications.filter((_, i) => i !== idx))}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  placeholder="Certificate Name"
                  value={newCert.name}
                  onChange={(e) => setNewCert({ ...newCert, name: e.target.value })}
                  className="input-field"
                />
                <input
                  type="text"
                  placeholder="Issuer"
                  value={newCert.issuer}
                  onChange={(e) => setNewCert({ ...newCert, issuer: e.target.value })}
                  className="input-field"
                />
                <input
                  type="number"
                  placeholder="Year"
                  value={newCert.year}
                  onChange={(e) => setNewCert({ ...newCert, year: e.target.value })}
                  className="input-field"
                />
                <button type="button" onClick={handleAddCert} className="btn-secondary">
                  <Plus className="h-4 w-4" /> Add Cert
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Briefcase className="h-4 w-4 text-indigo-600" /> Work Experience Timeline
              </h3>
              <div className="mb-3 space-y-2">
                {experience.map((ex, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                  >
                    <div>
                      <strong>{ex.role}</strong> at {ex.company} ({ex.startDate} – {ex.endDate})
                    </div>
                    <button
                      type="button"
                      onClick={() => setExperience(experience.filter((_, i) => i !== idx))}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                <input
                  type="text"
                  placeholder="Role"
                  value={newExp.role}
                  onChange={(e) => setNewExp({ ...newExp, role: e.target.value })}
                  className="input-field"
                />
                <input
                  type="text"
                  placeholder="Company"
                  value={newExp.company}
                  onChange={(e) => setNewExp({ ...newExp, company: e.target.value })}
                  className="input-field"
                />
                <input
                  type="text"
                  placeholder="Start (2022)"
                  value={newExp.startDate}
                  onChange={(e) => setNewExp({ ...newExp, startDate: e.target.value })}
                  className="input-field"
                />
                <input
                  type="text"
                  placeholder="End (Present)"
                  value={newExp.endDate}
                  onChange={(e) => setNewExp({ ...newExp, endDate: e.target.value })}
                  className="input-field"
                />
                <button type="button" onClick={handleAddExp} className="btn-secondary">
                  <Plus className="h-4 w-4" /> Add Role
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-bold text-slate-900">Weekly Availability Days</h3>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day, idx) => {
                  const active = weeklySlots.some((s) => s.dayOfWeek === idx);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDaySlot(idx)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button type="submit" disabled={saving} className="btn-primary">
            <CheckCircle2 className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>

      {user?.role === 'freelancer' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileText className="h-4 w-4 text-indigo-600" /> Resume / CV
              </h2>
              <label className="btn-secondary cursor-pointer !py-1.5">
                <Upload className="h-4 w-4" /> Upload PDF
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleResumeUpload}
                  className="hidden"
                />
              </label>
            </div>
            {profile?.resume?.url ? (
              <a
                href={profile.resume.url}
                target="_blank"
                rel="noreferrer"
                className="block rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm font-semibold text-indigo-700 hover:underline"
              >
                {profile.resume.filename || 'View Uploaded Resume'}
              </a>
            ) : (
              <p className="text-sm text-slate-500">No resume uploaded yet.</p>
            )}
          </div>

          <div className="card space-y-4">
            <h2 className="text-base font-bold text-slate-900">Portfolio Gallery</h2>
            <div className="space-y-2">
              {profile?.portfolio?.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePortfolio(item._id)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddPortfolio} className="space-y-2 border-t border-slate-100 pt-3">
              <input
                type="text"
                required
                placeholder="Project Title"
                value={portfolioItem.title}
                onChange={(e) => setPortfolioItem({ ...portfolioItem, title: e.target.value })}
                className="input-field"
              />
              <input
                type="text"
                placeholder="Short description"
                value={portfolioItem.description}
                onChange={(e) => setPortfolioItem({ ...portfolioItem, description: e.target.value })}
                className="input-field"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="url"
                  placeholder="Live URL"
                  value={portfolioItem.projectUrl}
                  onChange={(e) =>
                    setPortfolioItem({ ...portfolioItem, projectUrl: e.target.value })
                  }
                  className="input-field"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPortfolioFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600"
                />
              </div>
              <button type="submit" className="btn-secondary w-full">
                <Plus className="h-4 w-4" /> Add Portfolio Project
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileSettingsPage;
