import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RotateCcw, Search, User } from 'lucide-react';
import { EmployeeItem, LeaveRequestItem, LeaveTypeItem } from '../../types';
import { getLeaveTypeColor } from '../../utils/leaveCalendar';

export type LeaveStatus = LeaveRequestItem['status'];

export const ALL_STATUSES: { value: LeaveStatus; label: string; dotClass: string }[] = [
  { value: 'APPROVED', label: 'Approved', dotClass: 'bg-emerald-500' },
  { value: 'PENDING', label: 'Pending', dotClass: 'bg-amber-500' },
  { value: 'REJECTED', label: 'Rejected', dotClass: 'bg-red-500' },
  { value: 'CANCELLED', label: 'Cancelled', dotClass: 'bg-slate-400' },
];

export const DEFAULT_STATUS_FILTER: LeaveStatus[] = ['APPROVED', 'PENDING'];

interface CalendarFiltersProps {
  canViewTeam: boolean;
  currentUserId: string;
  employees: EmployeeItem[];
  selectedEmployeeIds: string[];
  onSelectedEmployeeIdsChange: (ids: string[]) => void;
  leaveTypes: LeaveTypeItem[];
  selectedLeaveTypeIds: string[];
  onSelectedLeaveTypeIdsChange: (ids: string[]) => void;
  selectedStatuses: LeaveStatus[];
  onSelectedStatusesChange: (statuses: LeaveStatus[]) => void;
  onClearFilters: () => void;
}

export function CalendarFilters({
  canViewTeam,
  currentUserId,
  employees,
  selectedEmployeeIds,
  onSelectedEmployeeIdsChange,
  leaveTypes,
  selectedLeaveTypeIds,
  onSelectedLeaveTypeIdsChange,
  selectedStatuses,
  onSelectedStatusesChange,
  onClearFilters,
}: CalendarFiltersProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredEmployees = employees.filter((emp) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.employeeCode.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q)
    );
  });

  const isMyLeavesOnly =
    selectedEmployeeIds.length === 1 && selectedEmployeeIds[0] === currentUserId;

  const toggleEmployee = (id: string) => {
    if (selectedEmployeeIds.includes(id)) {
      onSelectedEmployeeIdsChange(selectedEmployeeIds.filter((item) => item !== id));
    } else {
      onSelectedEmployeeIdsChange([...selectedEmployeeIds, id]);
    }
  };

  const toggleLeaveType = (id: string) => {
    if (selectedLeaveTypeIds.includes(id)) {
      onSelectedLeaveTypeIdsChange(selectedLeaveTypeIds.filter((item) => item !== id));
    } else {
      onSelectedLeaveTypeIdsChange([...selectedLeaveTypeIds, id]);
    }
  };

  const toggleStatus = (status: LeaveStatus) => {
    if (selectedStatuses.includes(status)) {
      if (selectedStatuses.length === 1) return; // keep at least one status active
      onSelectedStatusesChange(selectedStatuses.filter((s) => s !== status));
    } else {
      onSelectedStatusesChange([...selectedStatuses, status]);
    }
  };

  const isDefaultStatuses =
    selectedStatuses.length === DEFAULT_STATUS_FILTER.length &&
    DEFAULT_STATUS_FILTER.every((s) => selectedStatuses.includes(s));

  const hasActiveFilters =
    selectedEmployeeIds.length > 0 ||
    selectedLeaveTypeIds.length > 0 ||
    !isDefaultStatuses;

  const employeeButtonLabel =
    selectedEmployeeIds.length === 0
      ? 'All Employees'
      : selectedEmployeeIds.length === 1
      ? employees.find((e) => e.id === selectedEmployeeIds[0])?.name ?? '1 Employee'
      : `${selectedEmployeeIds.length} Employees`;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {canViewTeam && (
            <>
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="listbox"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  <span>{employeeButtonLabel}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {dropdownOpen && (
                  <div className="absolute left-0 mt-1.5 w-72 bg-white rounded-xl border border-slate-200 shadow-lg z-30 overflow-hidden">
                    <div className="p-2 border-b border-slate-100">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder="Search name, ID, department..."
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="max-h-60 overflow-y-auto p-1">
                      <button
                        type="button"
                        onClick={() => onSelectedEmployeeIdsChange([])}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <span>All Employees</span>
                        {selectedEmployeeIds.length === 0 && (
                          <Check className="w-3.5 h-3.5 text-indigo-600" />
                        )}
                      </button>

                      {filteredEmployees.map((emp) => {
                        const checked = selectedEmployeeIds.includes(emp.id);
                        return (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => toggleEmployee(emp.id)}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-left hover:bg-slate-50 cursor-pointer"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="text-xs font-medium text-slate-800 truncate">
                                {emp.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {emp.employeeCode} · {emp.department}
                              </div>
                            </div>
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-indigo-600 border-indigo-600 text-white'
                                  : 'border-slate-300'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}

                      {filteredEmployees.length === 0 && (
                        <div className="px-3 py-4 text-center text-xs text-slate-400">
                          No matching employees
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  onSelectedEmployeeIdsChange(isMyLeavesOnly ? [] : [currentUserId])
                }
                aria-pressed={isMyLeavesOnly}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isMyLeavesOnly
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                My Leaves
              </button>
            </>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 mr-1">Status:</span>
            {ALL_STATUSES.map((st) => {
              const active = selectedStatuses.includes(st.value);
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => toggleStatus(st.value)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear Filters
          </button>
        )}
      </div>

      {leaveTypes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-500 mr-1">Leave Type:</span>
          {leaveTypes.map((lt) => {
            const active = selectedLeaveTypeIds.includes(lt.id);
            const palette = getLeaveTypeColor(lt.code);
            return (
              <button
                key={lt.id}
                type="button"
                onClick={() => toggleLeaveType(lt.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? `${palette.bg} ${palette.border} ${palette.text} ring-1 ring-inset ring-current`
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${palette.dot}`} />
                {lt.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
