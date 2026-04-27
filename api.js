import { API_BASE_URL, KEY_TOKEN } from './config.js';

function getHeaders() {
    const token = localStorage.getItem(KEY_TOKEN);
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
}

export async function request(endpoint, options = {}) {
    try {
        const res = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                ...getHeaders(),
                ...options.headers
            }
        });

        const text = await res.text();
        let data;
        try {
            data = text ? JSON.parse(text) : {};
        } catch (err) {
            console.error('Invalid JSON response:', text);
            throw new Error(`Server returned invalid response (Status: ${res.status}). Please ensure the backend is running.`);
        }

        if (!res.ok) throw new Error(data.error || `Request failed with status ${res.status}`);
        return data;
    } catch (err) {
        if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
            throw new Error('Could not connect to the server. Please ensure the backend is running on port 5000.');
        }
        throw err;
    }
}

// Auth API
export const apiRegister = (userData) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData)
});

export const apiLogin = (credentials) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials)
});

export const apiForgotPassword = (email) => request('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
});

export const apiResetPassword = (data) => request('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(data)
});

// Summaries API
export const apiGetSummaries = () => request('/summaries');

export const apiSaveSummary = (summaryData) => request('/summaries', {
    method: 'POST',
    body: JSON.stringify(summaryData)
});

export const apiDeleteSummary = (id) => request(`/summaries/${id}`, {
    method: 'DELETE'
});

export const apiSummarize = (data) => {
    const isFormData = data instanceof FormData;
    const token = localStorage.getItem(KEY_TOKEN);
    
    const headers = {
        'Authorization': token ? `Bearer ${token}` : ''
    };
    if (!isFormData) headers['Content-Type'] = 'application/json';

    return fetch(`${API_BASE_URL}/summaries/summarize`, {
        method: 'POST',
        headers,
        body: isFormData ? data : JSON.stringify(data)
    }).then(async res => {
        const text = await res.text();
        let result;
        try {
            result = text ? JSON.parse(text) : {};
        } catch (err) {
            console.error('Summarization invalid JSON:', text);
            throw new Error(`Server error (${res.status}). The document might be too large or invalid.`);
        }
        
        if (!res.ok) throw new Error(result.error || 'Summarization failed');
        return result;
    }).catch(err => {
        console.error('Fetch error during summarization:', err);
        throw new Error(err.message || 'Network error: Failed to reach the summarization server.');
    });
};

