import { ArrowUpRight, Truck } from 'lucide-react';

export function FleetMark() {
    return (
        <span className="fleet-mark">
            <span className="fleet-mark-icon"><Truck size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            FleetFlow
        </span>
    );
}

export function WorkspaceHeader(props) {
    const { icon: Icon, title, description, facts, children } = props;
    return (
        <header className="workspace-heading" data-enter>
            <div className="workspace-heading-main">
                <span className="workspace-heading-icon"><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span>
                <div className="workspace-heading-copy">
                    <h1>{title}</h1>
                    <p>{description}</p>
                </div>
                {children && <div className="workspace-actions">{children}</div>}
            </div>
            {facts && (
                <dl className="workspace-facts">
                    {facts.map(([label, value]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </header>
    );
}

export function AuthShell({ title, description, children }) {
    return (
        <main className="fleet-auth" id="main-content">
            <section className="hero fleet-auth-hero" aria-labelledby="fleet-auth-title" data-enter>
                <div className="wrap fleet-auth-layout">
                    <div className="fleet-auth-form">
                        <FleetMark />
                        <div className="fleet-auth-content">
                            <h1 id="fleet-auth-title">{title}</h1>
                            <p>{description}</p>
                            {children}
                        </div>
                    </div>
                    <div className="fleet-auth-yard" aria-hidden="true" data-visual>
                        <div className="yard-map">
                            <i className="yard-road yard-road-top" />
                            <i className="yard-road yard-road-middle" />
                            <i className="yard-road yard-road-bottom" />
                            <i className="yard-road yard-road-spine" />
                            <i className="yard-route yard-route-top" />
                            <i className="yard-route yard-route-bottom" />
                            <i className="yard-node yard-node-first" />
                            <i className="yard-node yard-node-last" />
                            <span className="yard-truck"><Truck size={34} strokeWidth={1.5} /></span>
                        </div>
                        <div className="yard-title">
                            <p>Fleet operations</p>
                            <ArrowUpRight size={32} strokeWidth={1.25} />
                        </div>
                    </div>
                </div>
            </section>
        </main>
    );
}
