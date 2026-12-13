import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, User, X, XCircle } from 'lucide-react';
import { LeaveRequestItem } from '../../types';
import { getInitials, getLeaveTypeColor } from '../../utils/leaveCalendar';

export type DrawerState =
  | { type: 'leave'; leave: LeaveRequestItem }
  | { type: 'day'; isoDate: string; leaves: LeaveRequestItem[] }
  | null;

interface LeaveDetailDrawerProps {
  drawer: DrawerState;
  canApprove: boolean;
  onClose: () => void;
  onSelectLeave: (leave: LeaveRequestItem) => void;
  onReview: (id: string, decision: 'APPROVED' | 'REJECTED', comment?: string) => Promise<void>;
}

export function LeaveDetailDrawer({
  drawer,
  canApprove,
  onClose,
  onSelectLeave,
  onReview,
}: LeaveDetailDrawerProps) {
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setComment('');
    setError('');
  }, [drawer]);

  useEffect(() => {
    if (!drawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawer, onClose]);

  if (!drawer) return null;

  const handleAction = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    setError('');
    setSubmitting(true);
    try {
      await onReview(id, decision, comment.trim() || undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to review leave request');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadgeClass = (status: LeaveRequestItem['status']) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-emerald-100 text-emerald-800';
      case 'REJECTED':
        return 'bg-red-100 text-red-800';
      case 'CANCELLED':
        return 'bg-slate-200 text-slate-700';
      default:
        return 'bg-amber-100 text-amber-800';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              {drawer.type === 'day' ? `Leaves on ${drawer.isoDate}` : 'Leave Request Details'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {drawer.type === 'day' ? (
            drawer.leaves.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                No leaves scheduled on {drawer.isoDate}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {drawer.leaves.map((leave) => {
                  const palette = getLeaveTypeColor(leave.leaveType.code);
                  return (
                    <button
                      key={leave.id}
                      type="button"
                      onClick={() => onSelectLeave(leave)}
                      className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-slate-50 transition-colors cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">
                            {getInitials(leave.user?.name ?? 'Me')}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {leave.user?.name ?? 'My Leave'}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {leave.user?.department ?? ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass(
                            leave.status
                          )}`}
                        >
                          {leave.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-medium ${palette.bg} ${palette.text}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${palette.dot}`} />
                          {leave.leaveType.name}
                        </span>
                        <span className="text-slate-500">
                          {leave.startDate} → {leave.endDate} ({leave.daysCount}d)
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            (() => {
              const { leave } = drawer;
              const palette = getLeaveTypeColor(leave.leaveType.code);
              const isHalfDay = leave.daysCount % 1 !== 0;

              return (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-700 font-bold text-sm flex items-center justify-center">
                        {leave.user ? getInitials(leave.user.name) : <User className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900">
                          {leave.user?.name ?? 'My Leave'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {leave.user
                            ? `${leave.user.employeeCode} · ${leave.user.department}`
                            : 'Personal request'}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusBadgeClass(
                        leave.status
                      )}`}
                    >
                      {leave.status}
                    </span>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4 space-y-3 border border-slate-200 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Leave Type</span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold ${palette.bg} ${palette.text}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${palette.dot}`} />
                        {leave.leaveType.name}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Date Range</span>
                      <span className="font-medium text-slate-900">
                        {leave.startDate} → {leave.endDate}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Duration</span>
                      <span className="font-medium text-slate-900">
                        {leave.daysCount} day{leave.daysCount === 1 ? '' : 's'}
                        {isHalfDay ? ' (Half-day)' : ''}
                      </span>
                    </div>

                    {leave.reviewedBy && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Reviewed By</span>
                        <span className="font-medium text-slate-900">{leave.reviewedBy.name}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Reason
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 whitespace-pre-wrap">
                      {leave.reason}
                    </div>
                  </div>

                  {leave.reviewComment && (
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                        Review Comment
                      </div>
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-700">
                        {leave.reviewComment}
                      </div>
                    </div>
                  )}

                  {canApprove && leave.status === 'PENDING' && (
                    <div className="pt-4 border-t border-slate-200 space-y-3">
                      {error && (
                        <div className="p-2.5 rounded-lg bg-red-50 text-xs text-red-700">
                          {error}
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Review Comment (optional)
                        </label>
                        <textarea
                          rows={2}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Add an optional note for the employee..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleAction(leave.id, 'APPROVED')}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleAction(leave.id, 'REJECTED')}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
