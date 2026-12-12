import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Calendar, Clock, Sparkles, Video, CheckCircle2, XCircle } from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Spinner } from '../../components/common/UI';

const BookingsPage = () => {
  const [searchParams] = useSearchParams();
  const { user } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();

  const [freelancerId, setFreelancerId] = useState(searchParams.get('freelancerId') || '');
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [topic, setTopic] = useState('Project Kickoff & Milestone Alignment');
  const [selectedSlot, setSelectedSlot] = useState(null);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => (await api.get('/bookings/my')).data.bookings,
  });

  const { data: freelancersList = [] } = useQuery({
    queryKey: ['booking-freelancers'],
    enabled: user?.role === 'client',
    queryFn: async () => (await api.get('/profiles/freelancers')).data.freelancers,
  });

  const { data: slotsData, isFetching: slotsLoading } = useQuery({
    queryKey: ['freelancer-slots', freelancerId, date],
    enabled: Boolean(freelancerId && date),
    queryFn: async () => (await api.get(`/bookings/slots/${freelancerId}`, { params: { date } })).data,
  });

  const handleBookSlot = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return toast.error('Pick an available time slot');
    try {
      await api.post('/bookings', {
        freelancerId,
        date,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        topic,
      });
      toast.success('Consultation booked!');
      setSelectedSlot(null);
      queryClient.invalidateQueries(['my-bookings']);
      queryClient.invalidateQueries(['freelancer-slots', freelancerId, date]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Booking failed');
    }
  };

  const handleAutoSchedule = async () => {
    if (!freelancerId) return toast.error('Select a freelancer first');
    try {
      const { data } = await api.post('/bookings/auto-schedule', {
        freelancerId,
        topic,
        startFromDate: date,
      });
      toast.success(
        `Auto-scheduled for ${data.booking.date} at ${data.booking.startTime}!`
      );
      queryClient.invalidateQueries(['my-bookings']);
      queryClient.invalidateQueries(['freelancer-slots', freelancerId, date]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Auto-schedule failed');
    }
  };

  const handleStatusUpdate = async (bookingId, status) => {
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status });
      toast.success(`Booking ${status}`);
      queryClient.invalidateQueries(['my-bookings']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed');
    }
  };

  if (isLoading) return <Spinner text="Loading schedule..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-900">Availability Scheduler & Bookings</h1>

      {user?.role === 'client' && (
        <form onSubmit={handleBookSlot} className="card space-y-4">
          <h2 className="text-base font-bold text-slate-900">Schedule a Consultation</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              required
              value={freelancerId}
              onChange={(e) => {
                setFreelancerId(e.target.value);
                setSelectedSlot(null);
              }}
              className="input-field"
            >
              <option value="">Select Freelancer</option>
              {freelancersList.map((f) => (
                <option key={f._id} value={f.user?._id}>
                  {f.user?.name} ({f.location?.city})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedSlot(null);
              }}
              className="input-field"
            />
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Meeting topic"
              className="input-field"
            />
          </div>

          {freelancerId && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Available Slots ({slotsData?.timezone || 'Asia/Kolkata'})
              </p>
              {slotsLoading ? (
                <p className="text-xs text-slate-500">Checking slots...</p>
              ) : (slotsData?.slots || []).length === 0 ? (
                <p className="text-sm text-amber-600">
                  No open slots on {date}. Try another date or use Auto-Schedule!
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slotsData.slots.map((slot) => (
                    <button
                      key={slot.startTime}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        selectedSlot?.startTime === slot.startTime
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      {slot.startTime} – {slot.endTime}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={!selectedSlot} className="btn-primary">
              <Calendar className="h-4 w-4" /> Book Selected Slot
            </button>
            <button type="button" onClick={handleAutoSchedule} className="btn-secondary">
              <Sparkles className="h-4 w-4 text-indigo-600" /> Auto-Schedule Earliest Slot
            </button>
          </div>
        </form>
      )}

      {bookings.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No bookings yet"
          description="Scheduled consultations and kickoff calls appear here."
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b._id} className="card flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900">{b.topic}</h3>
                  <Badge
                    variant={
                      b.status === 'confirmed'
                        ? 'emerald'
                        : b.status === 'cancelled'
                          ? 'rose'
                          : 'amber'
                    }
                  >
                    {b.status}
                  </Badge>
                  {b.isAutoScheduled && <Badge variant="indigo">Auto-Scheduled</Badge>}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {b.date} • {b.startTime} – {b.endTime} ({b.timezone}) •{' '}
                  {user?.role === 'client' ? b.freelancer?.name : b.client?.name}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {b.meetingLink && b.status === 'confirmed' && (
                  <a
                    href={b.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !py-1.5 text-xs"
                  >
                    <Video className="h-3.5 w-3.5 text-indigo-600" /> Join Call
                  </a>
                )}
                {user?.role === 'freelancer' && b.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(b._id, 'confirmed')}
                    className="btn-primary !py-1.5 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm
                  </button>
                )}
                {['pending', 'confirmed'].includes(b.status) && (
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(b._id, 'cancelled')}
                    className="btn-secondary !py-1.5 text-xs !text-rose-600"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BookingsPage;
