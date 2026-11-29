import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import {
  FiTool, FiCheckCircle, FiPlus, FiAlertTriangle, FiClock, FiDollarSign, FiSearch, FiLayers
} from 'react-icons/fi';
import maintenanceApi from '../../api/maintenanceApi';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  StatusBadge, StatCard
} from '../../components/ui';

const CampusMaintenance = () => {
  const [activeTab, setActiveTab] = useState('active');
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({ total: 0, reported: 0, inProgress: 0, completed: 0, emergency: 0 });

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'electrical',
    location: '',
    priority: 'medium',
    description: '',
    assignedTechnician: '',
    technicianContact: '',
    estimatedCost: 0
  });

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ticketRes, statRes] = await Promise.all([
        maintenanceApi.getTickets(),
        maintenanceApi.getStats()
      ]);
      setTickets(ticketRes.data?.data || []);
      setStats(statRes.data?.data || { total: 0, reported: 0, inProgress: 0, completed: 0, emergency: 0 });
    } catch (err) {
      console.error(err);
      toast.error('Failed to load maintenance records');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await maintenanceApi.createTicket(form);
      toast.success('Maintenance work order created');
      setShowModal(false);
      setForm({
        title: '',
        category: 'electrical',
        location: '',
        priority: 'medium',
        description: '',
        assignedTechnician: '',
        technicianContact: '',
        estimatedCost: 0
      });
      loadData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to create work order');
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      await maintenanceApi.updateTicket(id, { status });
      toast.success(`Work order marked as ${status.replace('_', ' ')}`);
      loadData();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const filteredTickets = tickets.filter(t => {
    if (activeTab === 'active') return t.status === 'reported' || t.status === 'assigned';
    if (activeTab === 'in_progress') return t.status === 'in_progress';
    if (activeTab === 'completed') return t.status === 'completed';
    return true;
  });

  return (
    <Layout>
      <PageHeader
        title="Campus Facilities & Maintenance Work Orders"
        subtitle="Facility work orders, room repairs, laboratory maintenance, equipment servicing, technician dispatch, and repair costs."
        actions={
          <Button
            variant="primary"
            onClick={() => setShowModal(true)}
            className="flex items-center space-x-2 text-sm"
          >
            <FiPlus className="w-4 h-4" />
            <span>Raise Work Order</span>
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard title="Total Work Orders" tone="info" icon={FiLayers} value={stats.total} />
        <StatCard title="Open / Reported" tone="warning" icon={FiClock} value={stats.reported} />
        <StatCard title="In Progress" tone="purple" icon={FiTool} value={stats.inProgress} />
        <StatCard title="Completed" tone="success" icon={FiCheckCircle} value={stats.completed} />
      </div>

      <SubNavTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'active', label: 'Reported & Assigned', icon: FiClock, badge: stats.reported },
          { id: 'in_progress', label: 'In Progress Repairs', icon: FiTool, badge: stats.inProgress },
          { id: 'completed', label: 'Completed & Expenses', icon: FiCheckCircle, badge: stats.completed }
        ]}
      />

      {/* Control Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs mb-6 flex justify-between items-center gap-3">
        <div className="text-xs text-slate-500">
          Campus maintenance tickets ensure all classrooms, laboratories, and physical infrastructure remain safe and compliant.
        </div>
        <Button
          variant="primary"
          onClick={() => setShowModal(true)}
          className="flex items-center space-x-2 text-sm"
        >
          <FiPlus className="w-4 h-4" />
          <span>Raise Work Order</span>
        </Button>
      </div>

      {/* Table */}
      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>Work Order</TableHeader>
              <TableHeader>Category</TableHeader>
              <TableHeader>Location / Room</TableHeader>
              <TableHeader>Priority</TableHeader>
              <TableHeader>Technician</TableHeader>
              <TableHeader>Estimated Cost</TableHeader>
              <TableHeader>Status</TableHeader>
              <TableHeader>Actions</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-12 text-center text-sm text-slate-400">
                  Loading work orders...
                </TableCell>
              </TableRow>
            ) : filteredTickets.length === 0 ? (
              <TableEmpty colSpan={8} message="No maintenance work orders found for this view." />
            ) : (
              filteredTickets.map(t => (
                <TableRow key={t._id}>
                  <TableCell>
                    <span className="font-semibold text-slate-900 block">{t.title}</span>
                    <span className="text-xs text-slate-400">{t.description || 'No description provided'}</span>
                  </TableCell>
                  <TableCell className="capitalize text-xs font-medium text-slate-700">
                    {t.category?.replace('_', ' ')}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold text-primary-600">
                    {t.location}
                  </TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                      t.priority === 'emergency' ? 'bg-red-100 text-red-700' :
                      t.priority === 'high' ? 'bg-amber-100 text-amber-700' :
                      t.priority === 'medium' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {t.priority}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className="font-medium text-slate-800 block">{t.assignedTechnician || 'Unassigned'}</span>
                    {t.technicianContact && <span className="font-mono text-slate-400 text-[11px]">{t.technicianContact}</span>}
                  </TableCell>
                  <TableCell className="font-semibold text-xs text-slate-800">
                    ₹{(t.estimatedCost || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={
                        t.status === 'completed' ? 'success' :
                        t.status === 'in_progress' ? 'purple' :
                        t.status === 'assigned' ? 'info' : 'warning'
                      }
                      text={t.status?.replace('_', ' ').toUpperCase()}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      {t.status === 'reported' && (
                        <button
                          onClick={() => handleUpdateStatus(t._id, 'in_progress')}
                          className="text-xs px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-semibold"
                        >
                          Start Repair
                        </button>
                      )}
                      {t.status === 'in_progress' && (
                        <button
                          onClick={() => handleUpdateStatus(t._id, 'completed')}
                          className="text-xs px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded font-semibold"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableWrapper>

      {/* CREATE MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Raise Maintenance Work Order
            </h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Order Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Broken AC in Physics Lab 1"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50 capitalize"
                  >
                    <option value="electrical">Electrical</option>
                    <option value="plumbing">Plumbing</option>
                    <option value="furniture">Furniture / Carpentry</option>
                    <option value="it_hardware">IT & Computers</option>
                    <option value="laboratory">Laboratory Equipment</option>
                    <option value="civil_works">Civil & Masonry</option>
                    <option value="security_equipment">Security & Cameras</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Priority Level
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Facility Location
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Block C, Room 204 or Main Auditorium"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Issue Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe the issue and required repairs..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Technician
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rajesh Sharma"
                    value={form.assignedTechnician}
                    onChange={(e) => setForm({ ...form, assignedTechnician: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estimated Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.estimatedCost}
                    onChange={(e) => setForm({ ...form, estimatedCost: Number(e.target.value) })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Work Order
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default CampusMaintenance;
