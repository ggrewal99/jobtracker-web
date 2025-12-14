import axios from 'axios';
import { refreshToken, logout } from './auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Flag to prevent multiple simultaneous refresh attempts
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
	failedQueue.forEach((prom) => {
		if (error) {
			prom.reject(error);
		} else {
			prom.resolve(token);
		}
	});

	failedQueue = [];
};

// Setup axios interceptor for automatic token refresh
axios.interceptors.response.use(
	(response) => response,
	async (error) => {
		const originalRequest = error.config;

		// Skip interceptor for refresh endpoint to avoid infinite loops
		if (originalRequest.url?.includes('/auth/refresh')) {
			return Promise.reject(error);
		}

		if (error.response?.status === 401 && !originalRequest._retry) {
			// Check if we have a refresh token before attempting refresh
			if (typeof window !== 'undefined') {
				const storedData = localStorage.getItem('token');
				if (!storedData) {
					// No token at all, don't try to refresh
					return Promise.reject(error);
				}

				try {
					const tokenData = JSON.parse(storedData);
					if (
						!tokenData?.refreshToken ||
						tokenData.refreshToken.trim() === ''
					) {
						// No refresh token, logout user
						await logout();
						if (typeof window !== 'undefined') {
							window.location.href = '/auth/login';
						}
						return Promise.reject(error);
					}
				} catch (parseError) {
					// Invalid token data, logout user
					await logout();
					if (typeof window !== 'undefined') {
						window.location.href = '/auth/login';
					}
					return Promise.reject(error);
				}
			}

			if (isRefreshing) {
				// If already refreshing, queue this request
				return new Promise((resolve, reject) => {
					failedQueue.push({ resolve, reject });
				})
					.then((token) => {
						originalRequest.headers.Authorization = `Bearer ${token}`;
						return axios(originalRequest);
					})
					.catch((err) => {
						return Promise.reject(err);
					});
			}

			originalRequest._retry = true;
			isRefreshing = true;

			try {
				const tokenData = await refreshToken();
				if (
					tokenData?.accesssToken &&
					tokenData.accesssToken.trim() !== ''
				) {
					processQueue(null, tokenData.accesssToken);
					originalRequest.headers.Authorization = `Bearer ${tokenData.accesssToken}`;
					return axios(originalRequest);
				} else {
					// No valid token data, logout user
					console.error(
						'Token refresh returned invalid access token'
					);
					processQueue(
						new Error('Invalid token refresh response'),
						null
					);
					await logout();
					if (typeof window !== 'undefined') {
						window.location.href = '/auth/login';
					}
					return Promise.reject(error);
				}
			} catch (refreshError) {
				console.error('Token refresh failed:', refreshError);
				processQueue(refreshError, null);
				await logout();
				if (typeof window !== 'undefined') {
					window.location.href = '/auth/login';
				}
				return Promise.reject(refreshError);
			} finally {
				isRefreshing = false;
			}
		}

		return Promise.reject(error);
	}
);

export const getAuthHeaders = () => {
	if (typeof window !== 'undefined') {
		const token = localStorage.getItem('token');
		if (token) {
			try {
				const tokenData = JSON.parse(token);
				const accessToken = tokenData?.accesssToken;
				// Only return header if accessToken exists and is not empty
				if (accessToken && accessToken.trim() !== '') {
					return {
						Authorization: `Bearer ${accessToken}`,
					};
				}
			} catch (error) {
				console.error('Error parsing token:', error);
			}
		}
	}
	return {};
};

export const addNewJob = async (jobData) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.post(`${API_URL}/jobs`, jobData, {
			headers,
		});
		return response.data;
	} catch (error) {
		console.error('Job creation failed:', error);
		throw error;
	}
};

export const updateJob = async (jobData, jobId) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.patch(
			`${API_URL}/jobs/${jobId}`,
			jobData,
			{ headers }
		);
		return response.data;
	} catch (error) {
		console.error('Job update failed:', error);
		throw error;
	}
};

export const getJobs = async (params = {}) => {
	try {
		const headers = getAuthHeaders();
		const queryParams = new URLSearchParams();

		// Add optional parameters
		if (params.page) queryParams.append('page', params.page);
		if (params.limit) queryParams.append('limit', params.limit);
		if (params.sortBy) queryParams.append('sortBy', params.sortBy);
		if (params.sortOrder) queryParams.append('sortOrder', params.sortOrder);
		if (params.search) queryParams.append('search', params.search);
		if (params.status) queryParams.append('status', params.status);
		if (params.company) queryParams.append('company', params.company);
		if (params.position) queryParams.append('position', params.position);

		const queryString = queryParams.toString();
		const url = `${API_URL}/jobs${queryString ? `?${queryString}` : ''}`;

		const response = await axios.get(url, { headers });
		console.log('Fetched jobs inside apiGetjobs:', response.data);

		return response.data; // { jobs: [...], pagination: {...} }
	} catch (error) {
		console.error('Failed to fetch jobs:', error);
		throw error;
	}
};

export const deleteJob = async (jobId) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.delete(`${API_URL}/jobs/${jobId}`, {
			headers,
		});
		return response.data;
	} catch (error) {
		console.error('Failed to delete job:', error);
		throw error;
	}
};

export const deleteMultipleJobs = async (jobIds) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.post(
			`${API_URL}/jobs/delete-multiple-jobs`,
			{ ids: jobIds },
			{ headers }
		);
		return response.data;
	} catch (error) {
		console.error('Failed to delete multiple jobs:', error);
		throw error;
	}
};

export const addNewTask = async (taskData) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.post(`${API_URL}/tasks`, taskData, {
			headers,
		});
		return response.data;
	} catch (error) {
		console.error('Task creation failed:', error);
		throw error;
	}
};

export const getTasks = async () => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.get(`${API_URL}/tasks`, { headers });
		return response.data;
	} catch (error) {
		console.error('Failed to fetch tasks:', error);
		throw error;
	}
};

export const updateTask = async (taskData, taskId) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.patch(
			`${API_URL}/tasks/${taskId}`,
			taskData,
			{ headers }
		);
		return response.data;
	} catch (error) {
		console.error('Task update failed:', error);
		throw error;
	}
};

export const deleteTask = async (taskId) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.delete(`${API_URL}/tasks/${taskId}`, {
			headers,
		});
		return response.data;
	} catch (error) {
		console.error('Failed to delete task:', error);
		throw error;
	}
};

export const deleteMultipleTasks = async (taskIds) => {
	try {
		const headers = getAuthHeaders();
		const response = await axios.post(
			`${API_URL}/tasks/delete-multiple-tasks`,
			{ ids: taskIds },
			{ headers }
		);
		return response.data;
	} catch (error) {
		console.error('Failed to delete multiple tasks:', error);
		throw error;
	}
};
