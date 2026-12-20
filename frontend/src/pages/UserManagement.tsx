import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, RotateCcw, Trash2, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../context/useAuth';

interface ManagedUser {
  _id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'DEPARTMENT_ADMIN' | 'STUDENT';
  department: string | null;
  academicYear: string | null;
  semester: string | null;
  studentUSN: string | null;
  employeeId: string | null;
  accountStatus: 'ACTIVE' | 'INACTIVE';
}

const departments = [
  ['CSE', 'Computer Science and Engineering'], ['ECE', 'Electronics and Communication Engineering'],
  ['EEE', 'Electrical and Electronics Engineering'], ['ME', 'Mechanical Engineering'],
  ['CE', 'Civil Engineering'], ['ISE', 'Information Science and Engineering']
];

const UserManagement: React.FC = () => {
  const { apiFetch } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [view, setView] = useState<'all' | 'hods' | 'students' | 'create'>('all');
  const [showPassword, setShowPassword] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'STUDENT', department: 'CSE', academicYear: '1st Year', semester: '1', studentUSN: '', employeeId: '', accountStatus: 'ACTIVE' });

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/users');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Unable to load users');
      setUsers(data);
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadUsers(); }, []);

  const openCreate = (role: 'STUDENT' | 'DEPARTMENT_ADMIN' = 'STUDENT') => {
    setEditing(null);
    setForm({ name: '', email: '', password: '', role, department: 'CSE', academicYear: '1st Year', semester: '1', studentUSN: '', employeeId: '', accountStatus: 'ACTIVE' });
    setView('create');
  };

  const openEdit = (user: ManagedUser) => {
    setEditing(user);
    setForm({ name: user.name, email: user.email, password: '', role: user.role, department: user.department || 'CSE', academicYear: user.academicYear || '1st Year', semester: user.semester || '1', studentUSN: user.studentUSN || '', employeeId: user.employeeId || '', accountStatus: user.accountStatus || 'ACTIVE' });
    setView('create');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess('');
    try {
      const payload: any = { ...form };
      const res = await apiFetch(editing ? `/users/${editing._id}` : '/users', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Operation failed');
      setSuccess(editing ? 'User updated successfully.' : 'User account created successfully.');
      setEditing(null);
      await loadUsers();
      setView('all');
    } catch (err: any) { setError(err.message); }
  };

  const resetPassword = async (user: ManagedUser) => {
    const password = window.prompt(`Enter a new initial password for ${user.name}:`);
    if (!password) return;
    try {
      const res = await apiFetch(`/users/${user._id}/reset-password`, { method: 'POST', body: JSON.stringify({ password }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setSuccess(data.message);
    } catch (err: any) { setError(err.message); }
  };

  const toggleStatus = async (user: ManagedUser) => {
    const accountStatus = user.accountStatus === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
    if (!window.confirm(`${accountStatus === 'INACTIVE' ? 'Deactivate' : 'Activate'} ${user.name}?`)) return;
    try {
      const res = await apiFetch(`/users/${user._id}`, { method: 'PUT', body: JSON.stringify({ accountStatus }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setSuccess(`Account ${accountStatus.toLowerCase()} successfully.`);
      await loadUsers();
    } catch (err: any) { setError(err.message); }
  };

  const deleteUser = async (user: ManagedUser) => {
    if (!window.confirm(`Permanently delete ${user.name}? This cannot be undone.`)) return;
    try {
      const res = await apiFetch(`/users/${user._id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setSuccess(data.message);
      await loadUsers();
    } catch (err: any) { setError(err.message); }
  };

  const filtered = users.filter(user => {
    const matchesSearch = `${user.name} ${user.email} ${user.studentUSN || ''} ${user.employeeId || ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || user.role === roleFilter;
    const matchesDepartment = departmentFilter === 'ALL' || user.department === departmentFilter;
    const matchesStatus = statusFilter === 'ALL' || (user.accountStatus || 'ACTIVE') === statusFilter;
    const matchesView = view === 'hods' ? user.role === 'DEPARTMENT_ADMIN' : view === 'students' ? user.role === 'STUDENT' : true;
    return matchesSearch && matchesRole && matchesDepartment && matchesStatus && matchesView;
  });

  if (view === 'create') {
    return (
      <div className="max-w-3xl">
        <div className="flex items-center justify-between mb-5"><div><h2 className="text-xl font-bold text-slate-900">{editing ? 'Edit User Account' : 'Add New User'}</h2><p className="text-sm text-slate-500">Super Admin account provisioning</p></div><button onClick={() => setView('all')} className="text-sm font-bold text-slate-600">Cancel</button></div>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-slate-200 p-5 rounded-lg">
          <label className="text-sm font-bold text-slate-700">Full Name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal" /></label>
          <label className="text-sm font-bold text-slate-700">Email Address<input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal" /></label>
          {!editing && <label className="text-sm font-bold text-slate-700">Initial Password<div className="mt-1 relative"><input required type={showPassword ? 'text' : 'password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2 pr-10 font-normal" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-2.5 text-slate-400">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div></label>}
          <label className="text-sm font-bold text-slate-700">Role<select disabled={!editing && form.role === 'DEPARTMENT_ADMIN'} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal"><option value="STUDENT">Student</option><option value="DEPARTMENT_ADMIN">HOD</option></select></label>
          <label className="text-sm font-bold text-slate-700">Department<select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal">{departments.map(([code, name]) => <option key={code} value={code}>{code} - {name}</option>)}</select></label>
          {form.role === 'STUDENT' ? <><label className="text-sm font-bold text-slate-700">USN / Registration Number<input required={!editing} value={form.studentUSN} onChange={e => setForm({ ...form, studentUSN: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal" /></label><label className="text-sm font-bold text-slate-700">Academic Year<select value={form.academicYear} onChange={e => setForm({ ...form, academicYear: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal"><option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option></select></label><label className="text-sm font-bold text-slate-700">Semester<select value={form.semester} onChange={e => setForm({ ...form, semester: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal">{[1,2,3,4,5,6,7,8].map(n => <option key={n} value={n}>{n}</option>)}</select></label></> : <label className="text-sm font-bold text-slate-700">Employee ID<input required={!editing} value={form.employeeId} onChange={e => setForm({ ...form, employeeId: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal" /></label>}
          <label className="text-sm font-bold text-slate-700">Account Status<select value={form.accountStatus} onChange={e => setForm({ ...form, accountStatus: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-normal"><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
          <div className="sm:col-span-2 flex justify-end"><button type="submit" className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg font-bold text-sm">{editing ? 'Save Changes' : 'Create Account'}</button></div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-900">User Management</h2><p className="text-sm text-slate-500">Centralized accounts for students and HODs</p></div><button onClick={() => openCreate('STUDENT')} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-700 text-white rounded-lg text-sm font-bold"><UserPlus className="w-4 h-4" />Add New User</button></div>
      {success && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{success}</div>}{error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
      <div className="flex flex-wrap gap-2"><button onClick={() => setView('all')} className="px-3 py-2 rounded-lg text-sm font-bold bg-white border">All Users</button><button onClick={() => setView('hods')} className="px-3 py-2 rounded-lg text-sm font-bold bg-white border">Manage HODs</button><button onClick={() => setView('students')} className="px-3 py-2 rounded-lg text-sm font-bold bg-white border">Manage Students</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"><input placeholder="Search name, email, USN, or ID" value={search} onChange={e => setSearch(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" /><select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"><option value="ALL">All roles</option><option value="SUPER_ADMIN">Super Admin</option><option value="DEPARTMENT_ADMIN">HOD</option><option value="STUDENT">Student</option></select><select value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"><option value="ALL">All departments</option>{departments.map(([code]) => <option key={code} value={code}>{code}</option>)}</select><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
      {loading ? <div className="py-12 text-center text-slate-500">Loading users...</div> : <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg"><table className="w-full text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="text-left px-4 py-3">User</th><th className="text-left px-4 py-3">Role</th><th className="text-left px-4 py-3">Department</th><th className="text-left px-4 py-3">Status</th><th className="text-right px-4 py-3">Actions</th></tr></thead><tbody>{filtered.map(user => <tr key={user._id} className="border-t border-slate-100"><td className="px-4 py-3"><div className="font-bold text-slate-900">{user.name}</div><div className="text-xs text-slate-500">{user.email}</div></td><td className="px-4 py-3">{user.role === 'DEPARTMENT_ADMIN' ? 'HOD' : user.role === 'STUDENT' ? 'Student' : 'Super Admin'}</td><td className="px-4 py-3">{user.department || '-'}</td><td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-bold ${(user.accountStatus || 'ACTIVE') === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{user.accountStatus || 'ACTIVE'}</span></td><td className="px-4 py-3"><div className="flex justify-end gap-1">{user.role !== 'SUPER_ADMIN' && <><button title="Edit" onClick={() => openEdit(user)} className="p-2 text-slate-500 hover:text-purple-700"><Pencil className="w-4 h-4" /></button><button title="Reset Password" onClick={() => resetPassword(user)} className="p-2 text-slate-500 hover:text-indigo-700"><RotateCcw className="w-4 h-4" /></button><button title="Deactivate / Activate" onClick={() => toggleStatus(user)} className="p-2 text-slate-500 hover:text-amber-700"><Users className="w-4 h-4" /></button><button title="Delete" onClick={() => deleteUser(user)} className="p-2 text-slate-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button></>}</div></td></tr>)}</tbody></table></div>}
    </div>
  );
};

export default UserManagement;
