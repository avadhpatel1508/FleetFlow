import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/contexts';
import { AuthShell } from '../components/FleetWorkspace';
import usePageTitle from '../hooks/usePageTitle';

export default function Login() {
    usePageTitle('Sign in');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    async function handleSubmit(event) {
        event.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            await login(email, password);
            navigate('/');
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <AuthShell title="Sign in to FleetFlow" description="Use your fleet account to open your workspace.">
            <form onSubmit={handleSubmit}>
                {error && <p className="fleet-auth-error" role="alert">{error}</p>}
                <label className="fleet-auth-field">
                    Email address
                    <input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} />
                </label>
                <label className="fleet-auth-field">
                    Password
                    <input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />
                </label>
                <button className="fleet-button fleet-button-primary btn btn--primary" type="submit" disabled={isLoading}>
                    {isLoading ? 'Signing in…' : 'Sign in'}
                    <ArrowRight size={17} aria-hidden="true" />
                </button>
            </form>
            <p className="fleet-auth-footer">
                Need an account? <Link className="fleet-auth-link" to="/signup"><span className="link">Create an account</span></Link>
            </p>
        </AuthShell>
    );
}
