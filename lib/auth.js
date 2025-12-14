import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Helper function to get access token from localStorage
const getAccessToken = () => {
	if (typeof window === 'undefined') {
		return null;
	}

	try {
		const storedData = localStorage.getItem('token');
		if (!storedData) {
			return null;
		}
		const localStorageData = JSON.parse(storedData);
		return localStorageData?.accesssToken || null;
	} catch (error) {
		console.error('Error parsing token from localStorage:', error);
		return null;
	}
};

export const register = async (userData) => {
	try {
		const response = await axios.post(`${API_URL}/auth/register`, userData);
		return response.data;
	} catch (error) {
		console.error('Registration failed:', error);
		throw error;
	}
};

export const login = async (credentials) => {
	try {
		const response = await axios.post(`${API_URL}/auth/login`, credentials);
		localStorage.setItem('token', JSON.stringify(response.data));
		return response.data;
	} catch (error) {
		console.error('Login failed:', error);
		throw error;
	}
};

export const verifyEmail = async (token) => {
	try {
		const response = await axios.get(
			`${API_URL}/auth/verify-email?token=${token}`
		);
		return response.data;
	} catch (error) {
		console.error('Email verification failed:', error);
		throw error;
	}
};

export const requestPasswordReset = async (email) => {
	try {
		const response = await axios.post(`${API_URL}/auth/forgot-password`, {
			email,
		});
		return response.data;
	} catch (error) {
		console.error('Password reset request failed:', error);
		throw error;
	}
};

export const resetPassword = async (resetToken, newPassword) => {
	try {
		const response = await axios.post(
			`${API_URL}/auth/reset-password?token=${resetToken}`,
			{ newPassword }
		);
		return response.data;
	} catch (error) {
		console.error('Password reset failed:', error);
		throw error;
	}
};

export const changePassword = async (currentPassword, newPassword) => {
	const token = getAccessToken();
	if (!token) {
		throw new Error('No authentication token found.');
	}

	try {
		const response = await axios.put(
			`${API_URL}/auth/change-password`,
			{
				currentPassword,
				newPassword,
			},
			{
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json',
				},
			}
		);
		return response.data;
	} catch (error) {
		console.error('Password change failed:', error);
		throw error;
	}
};

export const refreshToken = async () => {
	try {
		if (typeof window === 'undefined') {
			return null;
		}

		const storedData = localStorage.getItem('token');
		if (!storedData) {
			return null;
		}

		const tokenData = JSON.parse(storedData);
		const refreshTokenValue = tokenData?.refreshToken;

		if (!refreshTokenValue || refreshTokenValue.trim() === '') {
			console.error('No valid refresh token found');
			return null;
		}

		const response = await axios.post(`${API_URL}/auth/refresh`, {
			refreshToken: refreshTokenValue,
		});

		// Check if response has the expected token structure
		if (
			!response.data ||
			(!response.data.accesssToken && !response.data.accessToken)
		) {
			throw new Error('Invalid refresh response: missing access token');
		}

		// Update tokens in localStorage
		// Handle both accesssToken (3 s's) and accessToken (2 s's) for compatibility
		const newAccessToken =
			response.data.accesssToken || response.data.accessToken;
		const updatedTokenData = {
			...tokenData,
			accesssToken: newAccessToken,
			refreshToken: response.data.refreshToken || refreshTokenValue, // Use new refresh token if provided, otherwise keep old one
		};

		if (response.data.user) {
			updatedTokenData.user = response.data.user;
		}

		localStorage.setItem('token', JSON.stringify(updatedTokenData));
		return updatedTokenData;
	} catch (error) {
		console.error('Token refresh failed:', error);
		// Clear tokens on refresh failure
		localStorage.removeItem('token');
		throw error;
	}
};

export const logout = async () => {
	if (typeof window === 'undefined') {
		return;
	}

	const token = getAccessToken();
	if (!token) {
		// If no token, just clear localStorage and return
		localStorage.removeItem('token');
		return;
	}

	try {
		await axios.post(
			`${API_URL}/auth/logout`,
			{},
			{
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json',
				},
			}
		);
		localStorage.removeItem('token');
	} catch (error) {
		console.error('Logout failed:', error);
		// Clear token even if API call fails
		localStorage.removeItem('token');
		throw error;
	}
};

export const getUser = () => {
	if (typeof window === 'undefined') {
		return null;
	}

	try {
		const token = localStorage.getItem('token');
		const user = token ? JSON.parse(token).user : null;
		return user;
	} catch (error) {
		console.error('Error parsing user from localStorage:', error);
		localStorage.removeItem('token');
		return null;
	}
};

export const updateUser = async (userData) => {
	const token = getAccessToken();
	if (!token) {
		throw new Error('No authentication token found.');
	}

	try {
		const response = await axios.put(`${API_URL}/auth/update`, userData, {
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json',
			},
		});
		if (response.data?.user) {
			const storedData = localStorage.getItem('token');
			if (storedData) {
				const updatedTokenData = JSON.parse(storedData);
				updatedTokenData.user = response.data.user;
				localStorage.setItem('token', JSON.stringify(updatedTokenData));
			}
		}

		return response.data.user;
	} catch (error) {
		console.error('Update failed:', error);
		throw error;
	}
};
