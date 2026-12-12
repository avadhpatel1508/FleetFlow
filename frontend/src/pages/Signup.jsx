import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/contexts';
import { AuthShell } from '../components/FleetWorkspace';
import usePageTitle from '../hooks/usePageTitle';

const vehicleTypes = ['Car', 'Truck', 'Van'];
const signupRoles = ['Driver', 'Dispatcher', 'Safety Officer', 'Financial Analyst'];

export default function Signup() {
    usePageTitle('Create account');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('Driver');
    const [staffCode, setStaffCode] = useState('');
    const [licenseExpiryDate, setLicenseExpiryDate] = useState('');
    const [allowedVehicleType, setAllowedVehicleType] = useState([]);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { register } = useAuth();
    const navigate = useNavigate();

    async function handleSubmit(event) {
        event.preventDefault();
        setError('');
        if (role === 'Driver' && !allowedVehicleType.length) {
            setError('Select at least one vehicle certification.');
            return;
        }
        setIsLoading(true);
        try {
            const details = role === 'Driver' ? { licenseExpiryDate, allowedVehicleType } : { staffCode };
            await register(name, email, password, role, details);
            navigate('/');
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <AuthShell title="Create an account" description="Choose your role to set up your FleetFlow account.">
            <form onSubmit={handleSubmit}>
                {error && <p className="fleet-auth-error" role="alert">{error}</p>}
                <label className="fleet-auth-field">
                    Full name
                    <input autoComplete="name" required value={name} onChange={event => setName(event.target.value)} />
                </label>
                <label className="fleet-auth-field">
                    Email address
                    <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
                </label>
                <label className="fleet-auth-field">
                    Role
                    <select value={role} onChange={event => setRole(event.target.value)}>
                        {signupRoles.map(item => <option key={item}>{item}</option>)}
                    </select>
                </label>
                {role === 'Driver' ? (
                    <>
                        <label className="fleet-auth-field">
                            License expiry date
                            <input type="date" required value={licenseExpiryDate} onChange={event => setLicenseExpiryDate(event.target.value)} />
                        </label>
                        <fieldset>
                            <legend>Vehicle certifications</legend>
                            {vehicleTypes.map(type => (
                                <label className="fleet-auth-choice" key={type}>
                                    <input type="checkbox" checked={allowedVehicleType.includes(type)} onChange={event => {
                                        const checked = event.target.checked;
                                        setAllowedVehicleType(current => checked ? [...current, type] : current.filter(item => item !== type));
                                    }} />
                                    {type}
                                </label>
                            ))}
                        </fieldset>
                    </>
                ) : (
                    <label className="fleet-auth-field">
                        Staff registration code
                        <input type="password" required value={staffCode} onChange={event => setStaffCode(event.target.value)} />
                    </label>
                )}
                <label className="fleet-auth-field">
                    Password
                    <input type="password" autoComplete="new-password" minLength={6} required value={password} onChange={event => setPassword(event.target.value)} />
                </label>
                <button className="fleet-button fleet-button-primary btn btn--primary" type="submit" disabled={isLoading}>
                    {isLoading ? 'Creating account…' : 'Create account'}
                    <ArrowRight size={17} aria-hidden="true" />
                </button>
            </form>
            <p className="fleet-auth-footer">
                Already have an account? <Link className="fleet-auth-link" to="/login"><span className="link">Sign in</span></Link>
            </p>
        </AuthShell>
    );
}
