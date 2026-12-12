import { WorkspaceHeader } from '../components/FleetWorkspace';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Search, Truck } from 'lucide-react';
import usePageTitle from '../hooks/usePageTitle';
import TruckLoader from '../components/TruckLoader';

const StatusPill = ({ status }) => {
    const colors = {
        'Available': 'is-available',
        'On Trip': 'is-on-trip',
        'In Shop': 'is-in-shop',
        'Retired': 'is-retired'
    };
    return (
        <span className={`vehicle-status ${colors[status] || colors.Retired}`}>
            {status}
        </span>
    );
};

const Vehicles = () => {
    const queryClient = useQueryClient();
    usePageTitle('Vehicles');
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [search, setSearch] = useState('');

    const { data: vehicles = [], isLoading } = useQuery({
        queryKey: ['vehicles'],
        queryFn: async () => {
            const { data } = await api.get('/vehicles');
            return data;
        }
    });

    const addMutation = useMutation({
        mutationFn: async (newVehicle) => {
            const { data } = await api.post('/vehicles', newVehicle);
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicles'] });
            setIsAddOpen(false);
        }
    });

    const toggleStatusMutation = useMutation({
        mutationFn: async ({ id, status }) => {
            const { data } = await api.put(`/vehicles/${id}`, { status });
            return data;
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicles'] })
    });

    const filteredVehicles = vehicles.filter(v =>
        v.model.toLowerCase().includes(search.toLowerCase()) ||
        v.licensePlate.toLowerCase().includes(search.toLowerCase())
    );

    const handleSubmit = (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);
        data.maxCapacity = Number(data.maxCapacity);
        data.odometer = Number(data.odometer);
        data.acquisitionCost = Number(data.acquisitionCost);
        if (data.licensePlate) {
            data.licensePlate = data.licensePlate.toUpperCase();
        }
        addMutation.mutate(data);
    };

    return (
        <div className="workspace-view space-y-6">
            <WorkspaceHeader icon={Truck} title="Vehicle registry"
                description="Review vehicle availability, capacity and odometer readings."
                facts={[['Vehicles', isLoading ? '—' : vehicles.length], ['Available', isLoading ? '—' : vehicles.filter(vehicle => vehicle.status === 'Available').length]]}>
                <button
                    onClick={() => setIsAddOpen(true)}
                    className="fleet-button btn fleet-button-primary btn--primary"
                >
                    <Plus className="w-5 h-5" />
                    Add vehicle
                </button>
            </WorkspaceHeader>

            <section className="vehicle-register" aria-label="Fleet inventory">
                <div className="vehicle-register-toolbar">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-muted)]" />
                        <input
                            type="text"
                            aria-label="Search model or license plate"
                            placeholder="Search model or license plate"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="fleet-search"
                        />
                    </div>
                </div>

                {isLoading ? (
                    <TruckLoader message="Loading vehicles..." />
                ) : (
                    <div className="fleet-table-scroll" tabIndex={0} role="region" aria-label="Vehicle registry table">
                        <table className="fleet-table w-full text-left text-sm text-[var(--text-secondary)]">
                            <thead className="text-xs uppercase bg-[var(--bg-hover)] text-[var(--text-muted)] font-mono tracking-widest">
                                <tr>
                                    <th className="px-6 py-4 rounded-tl-lg">Model</th>
                                    <th className="px-6 py-4">License plate</th>
                                    <th className="px-6 py-4">Type</th>
                                    <th className="px-6 py-4">Region</th>
                                    <th className="px-6 py-4">Capacity</th>
                                    <th className="px-6 py-4">Odometer</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4 text-right rounded-tr-lg">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="space-y-2">
                                {filteredVehicles.map(v => (
                                    <tr key={v._id}>
                                        <td className="px-6 py-4 font-semibold">{v.model}</td>
                                        <td className="px-6 py-4"><span className="vehicle-plate">{v.licensePlate}</span></td>
                                        <td className="px-6 py-4 text-[var(--text-muted)]">{v.type}</td>
                                        <td className="px-6 py-4 text-[var(--text-muted)]">{v.region}</td>
                                        <td className="px-6 py-4 tabular-nums">{v.maxCapacity.toLocaleString()} kg</td>
                                        <td className="px-6 py-4 tabular-nums">{v.odometer.toLocaleString()} km</td>
                                        <td className="px-6 py-4"><StatusPill status={v.status} /></td>
                                        <td className="px-6 py-4 text-right">
                                            {v.status === 'On Trip' ? <span aria-label="No actions available">—</span> : <button
                                                type="button"
                                                disabled={toggleStatusMutation.isPending}
                                                onClick={() => toggleStatusMutation.mutate({
                                                    id: v._id,
                                                    status: v.status === 'Available' ? 'Retired' : 'Available'
                                                })}
                                                className="fleet-button fleet-button-secondary btn btn--secondary"
                                            >
                                                {v.status === 'Available' ? 'Retire' : 'Activate'}
                                            </button>}
                                        </td>
                                    </tr>
                                ))}
                                {filteredVehicles.length === 0 && (
                                    <tr><td colSpan="8" className="text-center">No vehicles found.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Add Modal */}
            <AnimatePresence>
                {isAddOpen && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-xl z-50 flex items-center justify-center p-4">
                        <Motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Add vehicle"
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="bg-[var(--bg-panel)] p-5 sm:p-8 w-full max-w-2xl border border-slate-700 rounded-xl"
                        >
                            <div className="flex justify-between items-center mb-8">
                                <h2 className="text-2xl font-bold text-[var(--text-light)] tracking-normal">Add vehicle</h2>
                                <button type="button" aria-label="Close dialog" onClick={() => setIsAddOpen(false)} className="fleet-icon-button">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <div className="space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-1">Model name</label>
                                        <input id="vehicles-field-1" required name="model" type="text" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--text-light)] placeholder-[var(--text-dim)] focus:border-[var(--primary)] outline-none transition-all" placeholder="E.G. VOLVO FH16" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-2">License_Plate</label>
                                        <input id="vehicles-field-2" required name="licensePlate" type="text" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--text-light)] font-mono uppercase tracking-widest placeholder-[var(--text-dim)] focus:border-[var(--primary)] outline-none transition-all" placeholder="ABC-1234" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-3">Max_Capacity_KG</label>
                                        <input id="vehicles-field-3" required name="maxCapacity" type="number" min="0" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--accent-purple)] font-mono placeholder-[var(--text-dim)] focus:border-[var(--primary)] outline-none transition-all" placeholder="5000" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-4">Vehicle type</label>
                                        <select id="vehicles-field-4" required name="type" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--text-light)] focus:border-[var(--primary)] outline-none transition-all">
                                            <option value="">SELECT_TYPE...</option>
                                            <option value="Van">VAN</option>
                                            <option value="Truck">TRUCK</option>
                                            <option value="Car">CAR</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-5">Region</label>
                                        <input id="vehicles-field-5" required name="region" type="text" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--text-light)] placeholder-[var(--text-dim)] focus:border-[var(--primary)] outline-none transition-all uppercase" placeholder="NORTH_SECTOR" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-6">Acquisition cost_$</label>
                                        <input id="vehicles-field-6" required name="acquisitionCost" type="number" min="0" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--accent-green)] font-mono placeholder-[var(--text-dim)] focus:border-[var(--primary)] outline-none transition-all" placeholder="50000" />
                                    </div>
                                    <div className="sm:col-span-2 space-y-1">
                                        <label className="block text-xs font-mono text-[var(--text-secondary)] tracking-normal" htmlFor="vehicles-field-7">Initial odometer (km)</label>
                                        <input id="vehicles-field-7" name="odometer" type="number" defaultValue={0} min="0" className="w-full px-4 py-2 bg-[var(--bg-dark)] border-b border-[var(--text-dim)] text-[var(--accent-orange)] font-mono placeholder-[var(--text-dim)] focus:border-[var(--primary)] outline-none transition-all" placeholder="0" />
                                    </div>
                                </div>
                                <div className="flex justify-end gap-4 pt-8 mt-4 bg-[var(--bg-panel)]">
                                    <button type="button" onClick={() => setIsAddOpen(false)} className="px-6 py-2 text-[var(--text-muted)] hover:text-[var(--text-light)] hover:bg-[var(--bg-hover)] rounded uppercase text-sm font-bold tracking-widest transition-all">Cancel</button>
                                    <button type="submit" disabled={addMutation.isPending} className="fleet-button fleet-button-primary btn btn--primary">
                                        {addMutation.isPending ? 'Processing...' : 'Save vehicle'}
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

export default Vehicles;
