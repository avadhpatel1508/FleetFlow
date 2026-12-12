import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/contexts';
import { BarChart3, Droplet, LayoutDashboard, LogOut, Map, MessageSquare, Navigation, ShieldAlert, Truck, Users, Wrench, X } from 'lucide-react';
import { FleetMark } from './FleetWorkspace';

const officeRoles = ['Fleet Manager', 'Dispatcher', 'Safety Officer', 'Financial Analyst'];
const groups = [
    { label: 'Operations', items: [
        { name: 'Dashboard', path: '/', icon: LayoutDashboard, roles: officeRoles },
        { name: 'Vehicles', path: '/vehicles', icon: Truck, roles: ['Fleet Manager', 'Dispatcher'] },
        { name: 'Dispatch', path: '/dispatch', icon: Map, roles: ['Fleet Manager', 'Dispatcher'] },
        { name: 'My trips', path: '/driver-portal', icon: Navigation, roles: ['Driver'] },
        { name: 'Maintenance', path: '/maintenance', icon: Wrench, roles: ['Fleet Manager'] },
        { name: 'Fuel & expenses', path: '/fuel', icon: Droplet, roles: ['Fleet Manager', 'Financial Analyst'] },
    ] },
    { label: 'Workspace', items: [
        { name: 'Drivers', path: '/drivers', icon: Users, roles: ['Fleet Manager', 'Safety Officer'] },
        { name: 'Incidents', path: '/incidents', icon: ShieldAlert, roles: ['Fleet Manager', 'Safety Officer'] },
        { name: 'Analytics', path: '/analytics', icon: BarChart3, roles: ['Fleet Manager', 'Financial Analyst'] },
        { name: 'Messages', path: '/chat', icon: MessageSquare, roles: [...officeRoles, 'Driver'] },
    ] },
];

export default function Sidebar({ isOpen, setIsOpen }) {
    const { user, logout } = useAuth();
    const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

    return (
        <>
            {isOpen && <div className="fleet-navigation-scrim" onClick={() => setIsOpen(false)} aria-hidden="true" />}
            <aside className={`fleet-sidebar${isOpen ? ' is-open' : ''}`} id="fleet-navigation">
                <div className="fleet-sidebar-brand">
                    <FleetMark />
                    <button type="button" className="fleet-icon-button fleet-menu-close" onClick={() => setIsOpen(false)} aria-label="Close navigation">
                        <X size={21} aria-hidden="true" />
                    </button>
                </div>
                <nav className="fleet-nav" aria-label="Fleet navigation">
                    {groups.map(({ label, items }) => (
                        <div className="fleet-nav-group" key={label}>
                            <p>{label}</p>
                            {items.filter(item => item.roles.includes(user?.role)).map(({ name, path, icon }) => {
                                const Icon = icon;
                                return (
                                    <NavLink key={path} to={path} end className="fleet-nav-link" onClick={() => setIsOpen(false)}>
                                        <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                                        <span>{name}</span>
                                    </NavLink>
                                );
                            })}
                        </div>
                    ))}
                </nav>
                <div className="fleet-sidebar-footer">
                    <div className="fleet-account">
                        <span className="fleet-account-initials" aria-hidden="true">{initials}</span>
                        <div>
                            <strong>{user?.name}</strong>
                            <span>{user?.role}</span>
                        </div>
                    </div>
                    <button type="button" className="fleet-signout" onClick={logout}>
                        <LogOut size={17} aria-hidden="true" />
                        Sign out
                    </button>
                </div>
            </aside>
        </>
    );
}
