import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, UserPlus, X } from 'lucide-react';
import { MemberStatus, TeamMember, UserRole } from '../types';

interface UserManagementViewProps {
  members: TeamMember[];
  searchQuery: string;
  onInviteMember: (email: string, role: UserRole) => void;
  onUpdateMember: (id: string, updates: Partial<Pick<TeamMember, 'role' | 'status'>>) => void;
  onResendInvite: (member: TeamMember) => void;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  members,
  searchQuery,
  onInviteMember,
  onUpdateMember,
  onResendInvite,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('Finance Manager');
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('Employee');
  const [editStatus, setEditStatus] = useState<MemberStatus>('Active');

  const roleCounts = useMemo(() => {
    return {
      Admin: members.filter((m) => m.role === 'Admin').length,
      'Finance Manager': members.filter((m) => m.role === 'Finance Manager').length,
      Employee: members.filter((m) => m.role === 'Employee').length,
    };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      const matchesRole = roleFilter === 'all' || m.role === roleFilter;
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [members, roleFilter, searchQuery]);

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    onInviteMember(inviteEmail.trim(), inviteRole);
    setInviteEmail('');
    setInviteOpen(false);
  };

  const openEditModal = (member: TeamMember) => {
    setEditingMember(member);
    setEditRole(member.role);
    setEditStatus(member.status);
  };

  const handleSaveRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    onUpdateMember(editingMember.id, { role: editRole, status: editStatus });
    setEditingMember(null);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Role-Based Access Overview Cards */}
      <section aria-label="Role Permissions Overview" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-2 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-on-surface">Admin</h2>
            <span className="text-xs font-semibold text-on-primary-container whitespace-nowrap tabular-nums">
              {roleCounts.Admin} {roleCounts.Admin === 1 ? 'member' : 'members'}
            </span>
          </header>
          <p className="text-[13px] text-on-surface-variant">
            Manage organization, users, permissions, workflows, and view full audit logs.
          </p>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-2 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-on-surface">Finance Manager</h2>
            <span className="text-xs font-semibold text-on-secondary-container whitespace-nowrap tabular-nums">
              {roleCounts['Finance Manager']} {roleCounts['Finance Manager'] === 1 ? 'member' : 'members'}
            </span>
          </header>
          <p className="text-[13px] text-on-surface-variant">
            View invoices and reconciliation, review exceptions, approve or reject matches, and download reports.
          </p>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-2 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-on-surface">Employee</h2>
            <span className="text-xs font-semibold text-on-surface-variant whitespace-nowrap tabular-nums">
              {roleCounts.Employee} {roleCounts.Employee === 1 ? 'member' : 'members'}
            </span>
          </header>
          <p className="text-[13px] text-on-surface-variant">
            Upload documents, view assigned invoices, track processing status, and submit corrections.
          </p>
        </article>
      </section>

      {/* Team Members Toolbar & Table */}
      <section aria-label="Team Members" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-on-surface">Team Members</h2>
            <p className="text-[13px] text-on-surface-variant">
              Control workspace access and approval authority across your organization
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-xs font-medium text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="all">All Roles</option>
              <option value="Admin">Admin</option>
              <option value="Finance Manager">Finance Manager</option>
              <option value="Employee">Employee</option>
            </select>

            <button
              type="button"
              onClick={() => setInviteOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 transition-colors text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Invite User</span>
            </button>
          </div>
        </div>

        {/* Invite User Inline Panel */}
        {inviteOpen && (
          <form
            onSubmit={handleInviteSubmit}
            className="bg-surface-container border border-outline-variant rounded-md p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="invite-email" className="text-xs font-medium text-on-surface">Work Email</label>
              <input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com"
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="invite-role" className="text-xs font-medium text-on-surface">Assigned Role</label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as UserRole)}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="Finance Manager">Finance Manager</option>
                <option value="Employee">Employee</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div className="flex items-center gap-2 md:col-span-2">
              <button
                type="submit"
                className="px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-sm font-medium cursor-pointer"
              >
                Send Invite
              </button>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Members Table */}
        <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Member</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Role</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Status</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Last Active</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-surface-container-high/50 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium shrink-0 ${
                            member.role === 'Employee'
                              ? 'bg-surface-container-high text-on-surface'
                              : 'bg-primary-container text-on-primary-container'
                          }`}
                        >
                          {member.initials}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm text-on-surface">{member.name}</span>
                          <span className="text-[13px] text-on-surface-variant">{member.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                          member.role === 'Admin'
                            ? 'bg-primary-container text-on-primary-container'
                            : member.role === 'Finance Manager'
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container-high text-on-surface'
                        }`}
                      >
                        {member.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {member.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-xs font-semibold whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                          <span>Active</span>
                        </span>
                      ) : member.status === 'Invited' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-warning-container text-on-warning-container text-xs font-semibold whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
                          <span>Invited</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-error-container text-on-error-container text-xs font-semibold whitespace-nowrap">
                          <span>Suspended</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                      {member.lastActive}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        {member.status === 'Invited' && (
                          <button
                            type="button"
                            onClick={() => onResendInvite(member)}
                            className="text-xs font-medium text-on-primary-container hover:underline whitespace-nowrap cursor-pointer"
                          >
                            Resend
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          className="text-xs font-medium text-on-primary-container hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Edit Role
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Edit Role Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="edit-member-title">
          <div className="w-full max-w-md bg-surface-container border border-outline-variant rounded-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 id="edit-member-title" className="text-lg font-semibold text-on-surface">
                Edit Member Access
              </h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRole} className="flex flex-col gap-4">
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <p className="text-sm font-medium text-on-surface">{editingMember.name}</p>
                <p className="text-xs text-on-surface-variant">{editingMember.email}</p>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="edit-role-select" className="text-xs font-medium text-on-surface">Role</label>
                <select
                  id="edit-role-select"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="Admin">Admin</option>
                  <option value="Finance Manager">Finance Manager</option>
                  <option value="Employee">Employee</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="edit-status-select" className="text-xs font-medium text-on-surface">Account Status</label>
                <select
                  id="edit-status-select"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as MemberStatus)}
                  className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Invited">Invited</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-sm font-medium cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
