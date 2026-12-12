import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import { FleetMark } from './FleetWorkspace';

export default function Layout({ children }) {
    const [menuOpen, setMenuOpen] = useState(false);
    const menuButton = useRef(null);
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [pathname]);

    useEffect(() => {
        if (!menuOpen) return;
        document.querySelector('.fleet-menu-close')?.focus();
        const closeOnEscape = (event) => {
            if (event.key !== 'Escape') return;
            setMenuOpen(false);
            menuButton.current?.focus();
        };
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [menuOpen]);

    return (
        <div className="fleet-shell">
            <a className="fleet-skip" href="#main-content">Skip to content</a>
            <Sidebar isOpen={menuOpen} setIsOpen={setMenuOpen} />
            <div className="fleet-main">
                <header className="fleet-mobile-bar">
                    <FleetMark />
                    <button ref={menuButton} type="button" className="fleet-icon-button" onClick={() => setMenuOpen(true)}
                        aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="fleet-navigation">
                        <Menu size={21} aria-hidden="true" />
                    </button>
                </header>
                <main id="main-content" tabIndex={-1} className={pathname === '/' ? 'fleet-content fleet-dashboard' : 'fleet-content ops-page'}>
                    {children}
                </main>
            </div>
        </div>
    );
}
