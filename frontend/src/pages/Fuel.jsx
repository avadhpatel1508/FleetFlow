import { WorkspaceHeader } from '../components/FleetWorkspace';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../context/contexts';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Droplet } from 'lucide-react';
import usePageTitle from '../hooks/usePageTitle';
import TruckLoader from '../components/TruckLoader';

const Fuel = () => {
    const queryClient = useQueryClient();
    const { user } = useAuth();
    usePageTitle('Fuel & Expenses');
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const { data: logs = [], isLoading } = useQuery({
        queryKey: ['fuel'],
        queryFn: async () => {
            const { data } = await api.get('/fuel');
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
        mutationFn: async (newLog) => {
            const { data } = await api.post('/fuel', newLog);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fuel'] });
            setIsAddOpen(false);
            setErrorMsg('');
        },
        onError: (err) => {
            setErrorMsg(err.response?.data?.message || err.message);
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        setErrorMsg('');
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);
        data.cost = Number(data.cost);
        data.liters = Number(data.liters);
        createMutation.mutate(data);
    };

    return (
        <div className="workspace-view space-y-6">
            <WorkspaceHeader icon={Droplet} title="Fuel & expenses"
                description="Review fuel purchases by vehicle, date and cost."
                facts={[['Fuel entries', isLoading ? '—' : logs.length]]}>
                {user?.role === 'Fleet Manager' && (
                    <button
                        onClick={() => setIsAddOpen(true)}
                        className="fleet-button btn fleet-button-primary btn--primary"
                    >
                        <Plus className="w-4 h-4" />
                        Log fuel
                    </button>
                )}
            </WorkspaceHeader>

            <div className="bg-[var(--bg-panel)] rounded-xl border border-slate-800 flex flex-col">
                <div className="fleet-table-scroll" tabIndex={0} role="region" aria-label="Fuel & expenses table">
                    <table className="fleet-table w-full text-left text-sm text-slate-400">
                        <thead className="text-xs uppercase bg-slate-800/50 text-slate-300">
                            <tr>
                                <th className="px-6 py-4">Vehicle</th>
                                <th className="px-6 py-4">Liters</th>
                                <th className="px-6 py-4">Total Cost</th>
                                <th className="px-6 py-4">Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan="4"><TruckLoader message="Loading fuel logs..." /></td></tr>
                            ) : logs.map(l => (
                                <tr key={l._id} className="border-b border-slate-800 hover:bg-slate-800/20 transition-colors">
                                    <td className="px-6 py-4">
                                        <span className="font-medium text-white">{l.vehicleId?.model}</span>
                                        <span className="text-xs block text-slate-500">{l.vehicleId?.licensePlate}</span>
                                    </td>
                                    <td className="px-6 py-4 font-mono text-white">{l.liters} L</td>
                                    <td className="px-6 py-4 text-rose-400 font-mono">${l.cost.toFixed(2)}</td>
                                    <td className="px-6 py-4">{new Date(l.date).toLocaleDateString()}</td>
                                </tr>
                            ))}
                            {!isLoading && logs.length === 0 && (
                                <tr><td colSpan="4" className="p-6 text-center">No fuel logs found.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <AnimatePresence>
                {isAddOpen && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <Motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Log fuel expense"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-[var(--bg-panel)] border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl"
                        >
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-xl font-bold text-white">Log fuel expense</h2>
                                <button aria-label="Close dialog" onClick={() => { setIsAddOpen(false); setErrorMsg(''); }} className="fleet-icon-button">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {errorMsg && <div className="mb-4 text-red-400 text-sm bg-red-400/10 p-3 rounded">{errorMsg}</div>}

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="fuel-field-1">Vehicle</label>
                                    <select id="fuel-field-1" required name="vehicleId" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:border-indigo-500">
                                        <option value="">-- Select Vehicle --</option>
                                        {vehicles.map(v => (
                                            <option key={v._id} value={v._id}>{v.model} ({v.licensePlate})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="fuel-field-2">Total Liters</label>
                                    <input id="fuel-field-2" required name="liters" type="number" step="0.1" min="0" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:border-indigo-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="fuel-field-3">Total Cost ($)</label>
                                    <input id="fuel-field-3" required name="cost" type="number" step="0.01" min="0" className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-white outline-none focus:ring-2 focus:border-indigo-500" />
                                </div>

                                <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-800">
                                    <button type="button" onClick={() => setIsAddOpen(false)} className="px-4 py-2 text-slate-300 hover:text-white transition-colors font-medium">Cancel</button>
                                    <button type="submit" disabled={createMutation.isPending} className="fleet-button fleet-button-primary btn btn--primary">Save Record</button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Fuel;
