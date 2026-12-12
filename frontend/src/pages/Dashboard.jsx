import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, ArrowUpRight, CircleDollarSign, LayoutDashboard, Package, ShieldAlert, Truck, Users, Wrench } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link, Navigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth, useSocket } from '../context/contexts';
import usePageTitle from '../hooks/usePageTitle';
import './Dashboard.css';

const EVENT_ICONS = { trip: Truck, incident: ShieldAlert, maintenance: Wrench };
const DASHBOARD_QUERIES = new Set(['kpis', 'activity', 'recent-trips', 'weekly-trips']);
const DASHBOARD_EVENTS = ['vehicleUpdated', 'vehicleCreated', 'tripCreated', 'tripUpdated', 'incidentCreated', 'incidentDeleted', 'driverCreated', 'driverDeleted'];
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const currencyFormat = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const relativeTime = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });

const displayNumber = (value) => value == null ? '—' : numberFormat.format(value);

function activityTime(value) {
    const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);
    if (!Number.isFinite(minutes)) return '—';
    if (Math.abs(minutes) < 60) return relativeTime.format(minutes, 'minute');
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return relativeTime.format(hours, 'hour');
    return relativeTime.format(Math.round(hours / 24), 'day');
}

function getWeekDays(today) {
    const start = new Date(today);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return Array.from({ length: 7 }, (_, index) => {
        const day = new Date(start);
        day.setDate(day.getDate() + index);
        return day;
    });
}

function PanelMessage({ query, empty }) {
    if (query.isPending) return <p className="dashboard-message" role="status">Loading…</p>;
    if (query.isError) {
        return (
            <div className="dashboard-message" role="alert">
                <p>This section could not load.</p>
                <button className="fleet-button fleet-button-secondary btn btn--secondary" type="button" onClick={() => query.refetch()}>
                    Try again
                </button>
            </div>
        );
    }
    return empty ? <p className="dashboard-message">{empty}</p> : null;
}

function FleetMetrics({ kpis }) {
    const metrics = [
        { label: 'Pending cargo', value: kpis?.pendingCargo == null ? '—' : `${displayNumber(kpis.pendingCargo)} kg`, note: 'Draft and dispatched trips', icon: Package },
        { label: 'Registered drivers', value: displayNumber(kpis?.activeDrivers), note: 'Active driver records', icon: Users },
        { label: 'Vehicles in shop', value: displayNumber(kpis?.maintenanceAlerts), note: 'Unavailable for dispatch', icon: Wrench },
        { label: 'Trip revenue', value: kpis?.totalRevenue == null ? '—' : currencyFormat.format(kpis.totalRevenue), note: 'Completed trips', icon: CircleDollarSign },
    ];
    return (
        <dl className="dashboard-metrics" aria-label="Fleet metrics">
            {metrics.map(metric => {
                const { label, value, note, icon: Icon } = metric;
                return (
                    <div key={label} className="dashboard-metric">
                        <dt><Icon size={17} strokeWidth={1.7} aria-hidden="true" />{label}</dt>
                        <dd><strong>{value}</strong><span>{note}</span></dd>
                    </div>
                );
            })}
        </dl>
    );
}

function TripChart({ query, days }) {
    const counts = new Map();
    for (const trip of query.data ?? []) {
        const date = new Date(trip.createdAt).toDateString();
        counts.set(date, (counts.get(date) ?? 0) + 1);
    }
    const weeklyData = days.map((day) => ({
        name: day.toLocaleDateString(undefined, { weekday: 'short' }),
        date: longDate.format(day),
        trips: counts.get(day.toDateString()) ?? 0,
    }));
    const total = weeklyData.reduce((sum, day) => sum + day.trips, 0);
    return (
        <section className="dashboard-panel dashboard-chart-panel" aria-labelledby="trip-activity-title">
            <div className="dashboard-panel-heading">
                <div>
                    <h2 id="trip-activity-title">Trip activity</h2>
                    <p>{shortDate.formatRange(days[0], days[6])}</p>
                </div>
                {!query.isPending && !query.isError && (
                    <div className="dashboard-chart-total">
                        <strong>{displayNumber(total)}</strong>
                        <span>{total === 1 ? 'trip created' : 'trips created'}</span>
                    </div>
                )}
            </div>
            {query.isPending || query.isError ? <PanelMessage query={query} /> : (
                <div className="dashboard-chart">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart data={weeklyData} margin={{ top: 4, right: 6, bottom: 4, left: 0 }}>
                            <CartesianGrid vertical={false} stroke="var(--fleet-line)" strokeDasharray="3 4" />
                            <XAxis dataKey="name" tick={{ fill: 'var(--fleet-muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickMargin={10} interval={0} />
                            <YAxis allowDecimals={false} domain={[0, (max) => Math.max(max, 2)]} tick={{ fill: 'var(--fleet-muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={30} />
                            <Tooltip cursor={{ fill: '#263934', opacity: 0.6 }} labelFormatter={(_, entries) => entries?.[0]?.payload.date} contentStyle={{ background: 'var(--fleet-elevated)', border: '1px solid var(--fleet-line)', borderRadius: 8 }} labelStyle={{ color: 'var(--fleet-ink)' }} itemStyle={{ color: 'var(--fleet-accent)' }} />
                            <Bar dataKey="trips" name="Trips created" maxBarSize={46} radius={[5, 5, 0, 0]} isAnimationActive={false}>
                                {weeklyData.map(({ date }, index) => <Cell key={date} fill={index === 6 ? 'var(--fleet-accent)' : '#5e9783'} />)}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                    <ul className="sr-only">
                        {weeklyData.map(({ date, trips }) => <li key={date}>{date}, {trips} {trips === 1 ? 'trip' : 'trips'}</li>)}
                    </ul>
                </div>
            )}
        </section>
    );
}

function FleetUtilization({ query }) {
    const kpis = query.data;
    const rate = Number(kpis?.utilizationRate ?? 0);
    const offTrip = kpis ? Math.max(0, kpis.totalVehicles - kpis.activeFleet) : 0;
    return (
        <section className="dashboard-panel dashboard-utilization" aria-labelledby="fleet-utilization-title">
            <div className="dashboard-panel-heading">
                <div>
                    <h2 id="fleet-utilization-title">Fleet utilization</h2>
                    <p>Vehicles on active trips</p>
                </div>
                <Truck className="dashboard-panel-icon" size={18} strokeWidth={1.7} aria-hidden="true" />
            </div>
            {query.isPending || query.isError ? <PanelMessage query={query} /> : (
                <div className="dashboard-utilization-body">
                    <div className="dashboard-gauge" style={{ '--utilization': `${Math.min(100, Math.max(0, rate))}%` }}>
                        <div>
                            <strong>{displayNumber(rate)}%</strong>
                            <span>{displayNumber(kpis.activeFleet)} of {displayNumber(kpis.totalVehicles)} vehicles</span>
                        </div>
                    </div>
                    <dl className="dashboard-gauge-legend">
                        <div><dt><i aria-hidden="true" />On a trip</dt><dd>{displayNumber(kpis.activeFleet)}</dd></div>
                        <div><dt><i aria-hidden="true" />Off trip</dt><dd>{displayNumber(offTrip)}</dd></div>
                    </dl>
                </div>
            )}
        </section>
    );
}

function RecentTrips({ query }) {
    const trips = query.data ?? [];
    return (
        <section className="dashboard-panel" aria-labelledby="recent-trips-title">
            <div className="dashboard-panel-heading">
                <div>
                    <h2 id="recent-trips-title">Recent trips</h2>
                    <p>Latest dispatch records</p>
                </div>
            </div>
            {query.isPending || query.isError || trips.length === 0 ? (
                <PanelMessage query={query} empty="No trips yet." />
            ) : (
                <div className="fleet-table-scroll" tabIndex={0} role="region" aria-labelledby="recent-trips-title">
                    <table className="fleet-table dashboard-trips">
                        <thead>
                            <tr>
                                <th scope="col">Vehicle</th>
                                <th scope="col" className="dashboard-trip-driver">Driver</th>
                                <th scope="col">Cargo</th>
                                <th scope="col">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {trips.map((trip) => (
                                <tr key={trip._id}>
                                    <td>
                                        <strong>{trip.vehicleId?.model || trip.vehicleId?.licensePlate || 'Unassigned'}</strong>
                                        {trip.vehicleId?.model && trip.vehicleId.licensePlate && <span>{trip.vehicleId.licensePlate}</span>}
                                        <span className="dashboard-trip-driver-compact">{trip.driverId?.name || 'Unassigned driver'}</span>
                                    </td>
                                    <td className="dashboard-trip-driver">{trip.driverId?.name || 'Unassigned'}</td>
                                    <td>{trip.cargoWeight == null ? '—' : `${displayNumber(trip.cargoWeight)} kg`}</td>
                                    <td><span className="dashboard-trip-status" data-status={trip.status}>{trip.status}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

function ActivityFeed({ query }) {
    const activity = query.data ?? [];
    return (
        <section className="dashboard-panel" aria-labelledby="recent-activity-title">
            <div className="dashboard-panel-heading">
                <h2 id="recent-activity-title">Recent activity</h2>
                <Activity className="dashboard-panel-icon" size={18} strokeWidth={1.7} aria-hidden="true" />
            </div>
            {query.isPending || query.isError || activity.length === 0 ? (
                <PanelMessage query={query} empty="No activity recorded yet." />
            ) : (
                <ol className="dashboard-activity">
                    {activity.map((event, index) => {
                        const Icon = EVENT_ICONS[event.type] || Activity;
                        return (
                            <li key={`${event.type}-${event.time}-${index}`}>
                                <span className="dashboard-activity-icon" data-kind={event.type}><Icon size={16} strokeWidth={1.7} aria-hidden="true" /></span>
                                <div>
                                    <p>{event.title}</p>
                                    {event.detail && <p>{event.detail}</p>}
                                </div>
                                <time dateTime={event.time}>{activityTime(event.time)}</time>
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}

function FleetDashboard({ role }) {
    const socket = useSocket();
    const queryClient = useQueryClient();
    const today = new Date();
    const days = getWeekDays(today);
    const startDate = days[0].toISOString();
    usePageTitle('Fleet overview');

    const kpis = useQuery({
        queryKey: ['kpis'],
        queryFn: async ({ signal }) => (await api.get('/analytics/kpi', { signal })).data,
    });
    const activity = useQuery({
        queryKey: ['activity'],
        queryFn: async ({ signal }) => (await api.get('/analytics/activity', { signal })).data,
        refetchInterval: 30000,
    });
    const recentTrips = useQuery({
        queryKey: ['recent-trips'],
        queryFn: async ({ signal }) => (await api.get('/trips', { params: { limit: 8 }, signal })).data,
        refetchInterval: 15000,
    });
    const weeklyTrips = useQuery({
        queryKey: ['weekly-trips', startDate],
        queryFn: async ({ signal }) => (await api.get('/trips', { params: { since: startDate }, signal })).data,
        refetchInterval: 30000,
    });

    useEffect(() => {
        if (!socket) return;
        const events = ['connect', ...DASHBOARD_EVENTS];
        const refresh = () => queryClient.invalidateQueries({
            predicate: ({ queryKey }) => DASHBOARD_QUERIES.has(queryKey[0]),
        });
        events.forEach(event => socket.on(event, refresh));
        return () => events.forEach(event => socket.off(event, refresh));
    }, [socket, queryClient]);

    const canDispatch = role === 'Fleet Manager' || role === 'Dispatcher';
    return (
        <div className="dashboard-view">
            <header className="workspace-heading dashboard-heading" data-enter>
                <div className="workspace-heading-main">
                    <span className="workspace-heading-icon"><LayoutDashboard size={23} strokeWidth={1.7} aria-hidden="true" /></span>
                    <div className="workspace-heading-copy">
                        <h1>Fleet overview</h1>
                        <p>{longDate.format(today)}</p>
                    </div>
                    {canDispatch && (
                        <div className="workspace-actions">
                            <Link to="/dispatch" className="fleet-button fleet-button-primary btn btn--primary">
                                Open dispatch <ArrowUpRight size={16} aria-hidden="true" />
                            </Link>
                        </div>
                    )}
                </div>
            </header>
            <FleetMetrics kpis={kpis.data} />
            <div className="dashboard-grid">
                <TripChart query={weeklyTrips} days={days} />
                <FleetUtilization query={kpis} />
                <RecentTrips query={recentTrips} />
                <ActivityFeed query={activity} />
            </div>
        </div>
    );
}

export default function Dashboard() {
    const { user } = useAuth();
    return user?.role === 'Driver' ? <Navigate to="/driver-portal" replace /> : <FleetDashboard role={user?.role} />;
}
