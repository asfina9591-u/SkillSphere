import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { Modal } from '../common/UI';

const ReviewFormModal = ({ open, onClose, gigId, revieweeId, onSubmitted }) => {
  const [form, setForm] = useState({
    rating: 5,
    quality: 5,
    communication: 5,
    timeliness: 5,
    professionalism: 5,
    comment: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/reviews', {
        gigId,
        revieweeId,
        rating: Number(form.rating),
        subRatings: {
          quality: Number(form.quality),
          communication: Number(form.communication),
          timeliness: Number(form.timeliness),
          professionalism: Number(form.professionalism),
        },
        comment: form.comment,
      });
      toast.success('Verified review submitted!');
      onSubmitted?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Submit Verified Review">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {[
            ['rating', 'Overall Rating'],
            ['quality', 'Work Quality'],
            ['communication', 'Communication'],
            ['timeliness', 'Timeliness'],
            ['professionalism', 'Professionalism'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-slate-700">{label} (1-5)</label>
              <select
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="input-field"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Detailed Feedback</label>
          <textarea
            rows={4}
            required
            minLength={12}
            value={form.comment}
            onChange={(e) => setForm({ ...form, comment: e.target.value })}
            placeholder="Share specific details about collaboration, deliverables, and reliability..."
            className="input-field"
          />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? 'Submitting...' : 'Submit Verified Review'}
        </button>
      </form>
    </Modal>
  );
};

export default ReviewFormModal;
