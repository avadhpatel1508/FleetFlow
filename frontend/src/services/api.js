import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'https://fleetflow-uldj.onrender.com/api', // Point to backend API
});

export const getStoredUser = () => {
    try {
        const user = JSON.parse(localStorage.getItem('userInfo'));
        return typeof user?.token === 'string' ? user : null;
    } catch {
        return null;
    }
};

// Request interceptor for API calls
api.interceptors.request.use(
    (config) => {
        const token = getStoredUser()?.token;
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const token = getStoredUser()?.token;
        const publicRequest = ['/auth/login', '/auth/register'].includes(error.config?.url);
        if (error.response?.status === 401 && !publicRequest && token &&
            error.config?.headers.Authorization === `Bearer ${token}`) {
            localStorage.removeItem('userInfo');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default api;
