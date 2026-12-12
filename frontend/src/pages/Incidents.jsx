import { WorkspaceHeader } from '../components/FleetWorkspace';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Plus, X, ShieldAlert, AlertTriangle, AlertCircle, Info, Trash2 } from 'lucide-react';
import { useAuth } from '../context/contexts';
import usePageTitle from '../hooks/usePageTitle';
import TruckLoader from '../components/TruckLoader';

const SEVERITY_CONFIG = {
    'Low': { color: 'bg-sky-500/10 text-sky-400 border-sky-500/20', icon: Info, dot: 'bg-sky-400' },
    'Medium': { color: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: AlertTriangle, dot: 'bg-amber-400' },
    'Critical': { color: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: AlertCircle, dot: 'bg-rose-400' },
};

const SeverityPill = ({ severity }) => {
    const cfg = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG['Low'];
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full border ${cfg.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
            {severity}
        </span>
    );
};

const Incidents = () => {
    const queryClient = useQueryClient();
    const { user } = useAuth();
    usePageTitle('Safety & Incidents');
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [formRef, setFormRef] = React.useState(null);

    const closeModal = () => {
        setIsAddOpen(false);
        setErrorMsg('');
        if (formRef) formRef.reset();
    };

    const { data: incidents = [], isLoading } = useQuery({
        queryKey: ['incidents'],
        queryFn: async () => {
            const { data } = await api.get('/incidents');
            return data;
        }
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: async () => {
            const { data } = await api.get('/drivers');
            return data;
        }
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: async () => {
            const { data } = await api.get('/vehicles');
            return data;
        }
    });

    const createMutation = useMutation({
        mutationFn: async (payload) => {
            const { data } = await api.post('/incidents', payload);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['incidents'] });
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
            closeModal();
        },
        onError: (err) => setErrorMsg(err.response?.data?.message || err.message)
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            await api.delete(`/incidents/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['incidents'] });
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        setErrorMsg('');
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);
        // Strip empty vehicleId — empty string fails Mongoose ObjectId validation
        if (!data.vehicleId || data.vehicleId === '') delete data.vehicleId;
        if (!data.driverId || data.driverId === '') {
            setErrorMsg('Please select a driver.');
            return;
        }
        createMutation.mutate(data);
    };

    const criticalCount = incidents.filter(i => i.severity === 'Critical').length;
    const mediumCount = incidents.filter(i => i.severity === 'Medium').length;
    const totalDriversAffected = new Set(incidents.map(i => i.driverId?._id).filter(Boolean)).size;

    return (
        <div className="workspace-view space-y-6">
            {/* Header */}
            <WorkspaceHeader icon={ShieldAlert} title="Safety incidents"
                description="Review reported events and driver safety penalties."
                facts={[
                    ['Critical', isLoading ? '—' : criticalCount],
                    ['Medium', isLoading ? '—' : mediumCount],
                    ['Drivers affected', isLoading ? '—' : totalDriversAffected],
                ]}>
                <button
                    onClick={() => setIsAddOpen(true)}
                    className="fleet-button btn fleet-button-primary btn--primary"
                >
                    <Plus className="w-4 h-4" /> Log incident
                </button>
            </WorkspaceHeader>

            {/* Incidents Table */}
            <div className="bg-[var(--bg-panel)] rounded-xl border border-slate-800">
                <div className="fleet-table-scroll" tabIndex={0} role="region" aria-label="Safety incidents table">
                    <table className="fleet-table w-full text-left text-sm text-slate-400">
                        <thead className="text-xs uppercase bg-slate-800/50 text-slate-300">
                            <tr>
                                <th className="px-6 py-4">Date</th>
                                <th className="px-6 py-4">Driver</th>
                                <th className="px-6 py-4">Type</th>
                                <th className="px-6 py-4">Severity</th>
                                <th className="px-6 py-4">Penalty</th>
                                <th className="px-6 py-4">Description</th>
                                <th className="px-6 py-4">Reported By</th>
                                {user?.role === 'Fleet Manager' && <th className="px-6 py-4" />}
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan="8"><TruckLoader message="Loading incidents..." /></td></tr>
                            ) : incidents.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="p-12 text-center">
                                        <ShieldAlert className="w-10 h-10 mx-auto mb-3 opacity-20" />
                                        <p>No incidents recorded.</p>
                                    </td>
                                </tr>
                            ) : incidents.map(inc => (
                                <tr key={inc._id} className="border-b border-slate-800 hover:bg-slate-800/20 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {new Date(inc.date).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 font-medium text-white whitespace-nowrap">
                                        {inc.driverId?.name || 'Unknown'}
                                        <span className="block text-xs text-slate-500 font-normal">
                                            Safety Score: {inc.driverId?.safetyScore ?? '—'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">{inc.type}</td>
                                    <td className="px-6 py-4"><SeverityPill severity={inc.severity} /></td>
                                    <td className="px-6 py-4">
                                        <span className="text-rose-400 font-mono font-medium">
                                            -{inc.penaltyApplied} pts
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 max-w-xs truncate text-slate-300">{inc.description}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">{inc.reportedBy?.name || '—'}</td>
                                    {user?.role === 'Fleet Manager' && (
                                        <td className="px-6 py-4 text-right">
                                            <button
                                                onClick={() => deleteMutation.mutate(inc._id)}
                                                className="text-slate-600 hover:text-rose-400 transition-colors"
                                                title="Delete & Reverse Penalty"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Log incident Modal */}
            <AnimatePresence>
                {isAddOpen && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <Motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Log incident"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-[var(--bg-panel)] border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl"
                        >
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                        <ShieldAlert className="w-5 h-5 text-rose-400" />
                                        Log Safety Incident
                                    </h2>
                                    <p className="text-xs text-slate-400 mt-1">Penalties are automatically applied to the driver's safety score.</p>
                                </div>
                                <button aria-label="Close dialog" onClick={closeModal} className="fleet-icon-button">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {errorMsg && <div className="mb-4 text-red-400 text-sm bg-red-400/10 p-3 rounded-lg">{errorMsg}</div>}

                            <form ref={setFormRef} onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="incidents-field-1">Driver *</label>
                                    <select id="incidents-field-1" required name="driverId" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:ring-rose-500">
                                        <option value="">-- Select Driver --</option>
                                        {drivers.map(d => (
                                            <option key={d._id} value={d._id}>{d.name} (Score: {d.safetyScore})</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="incidents-field-2">Vehicle Involved (optional)</label>
                                    <select id="incidents-field-2" name="vehicleId" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:ring-rose-500">
                                        <option value="">-- No vehicle / Unknown --</option>
                                        {vehicles.map(v => (
                                            <option key={v._id} value={v._id}>{v.model} ({v.licensePlate})</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="incidents-field-3">Incident Type *</label>
                                        <select id="incidents-field-3" required name="type" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:ring-rose-500">
                                            <option value="">-- Select Type --</option>
                                            <option>Accident</option>
                                            <option>Traffic Violation</option>
                                            <option>Cargo Damage</option>
                                            <option>Safety Complaint</option>
                                            <option>Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="incidents-field-4">Severity *</label>
                                        <select id="incidents-field-4" required name="severity" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:ring-rose-500">
                                            <option value="">-- Select Severity --</option>
                                            <option value="Low">Low (-5 pts)</option>
                                            <option value="Medium">Medium (-15 pts)</option>
                                            <option value="Critical">Critical (-30 pts)</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="incidents-field-5">Incident Date *</label>
                                    <input id="incidents-field-5" required name="date" type="date" defaultValue={new Date().toISOString().split('T')[0]}
                                        className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:ring-rose-500" />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="incidents-field-6">Description *</label>
                                    <textarea id="incidents-field-6" required name="description" rows={3} placeholder="Describe what happened in detail..."
                                        className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:ring-rose-500 resize-none" />
                                </div>

                                {/* Penalty Preview */}
                                <div className="bg-rose-500/5 border border-rose-500/20 rounded-lg p-3 text-sm text-rose-300">
                                    <p className="font-medium mb-0.5">⚠️ Penalty Preview</p>
                                    <p className="text-rose-400/70 text-xs">Low = -5 pts · Medium = -15 pts · Critical = -30 pts from driver's safety score.</p>
                                </div>

                                <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-800">
                                    <button type="button" onClick={closeModal} className="px-4 py-2 text-slate-300 hover:text-white font-medium">Cancel</button>
                                    <button type="submit" disabled={createMutation.isPending}
                                        className="fleet-button fleet-button-primary btn btn--primary">
                                        {createMutation.isPending ? 'Saving...' : 'File Report'}
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Incidents;
