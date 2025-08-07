import axios, { AxiosResponse } from 'axios';
import toast from 'react-hot-toast';
import {
  AuthResponse,
  Environment,
  EnvironmentListResponse,
  CreateEnvironmentRequest,
  EnvironmentStatus,
  DeploymentRequest,
  DashboardStats,
  GitHubBranch,
  GitHubCommit,
  ApiError,
} from '../types';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

// Create axios instance
const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 30000,
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    
    const message = error.response?.data?.message || 'An error occurred';
    toast.error(message);
    
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (username: string, password: string): Promise<AuthResponse> => {
    const response: AxiosResponse<AuthResponse> = await api.post('/auth/login', {
      username,
      password,
    });
    return response.data;
  },

  register: async (username: string, password: string, role?: string): Promise<AuthResponse> => {
    const response: AxiosResponse<AuthResponse> = await api.post('/auth/register', {
      username,
      password,
      role,
    });
    return response.data;
  },
};

// Environment API
export const environmentAPI = {
  list: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    type?: string;
    creator?: string;
  }): Promise<EnvironmentListResponse> => {
    const response: AxiosResponse<EnvironmentListResponse> = await api.get('/environments', {
      params,
    });
    return response.data;
  },

  get: async (id: string): Promise<Environment> => {
    const response: AxiosResponse<Environment> = await api.get(`/environments/${id}`);
    return response.data;
  },

  create: async (data: CreateEnvironmentRequest): Promise<Environment> => {
    const response: AxiosResponse<Environment> = await api.post('/environments', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Environment>): Promise<Environment> => {
    const response: AxiosResponse<Environment> = await api.put(`/environments/${id}`, data);
    return response.data;
  },

  destroy: async (id: string): Promise<{ message: string }> => {
    const response: AxiosResponse<{ message: string }> = await api.delete(`/environments/${id}`);
    return response.data;
  },

  start: async (id: string): Promise<{ message: string }> => {
    const response: AxiosResponse<{ message: string }> = await api.post(`/environments/${id}/start`);
    return response.data;
  },

  stop: async (id: string): Promise<{ message: string }> => {
    const response: AxiosResponse<{ message: string }> = await api.post(`/environments/${id}/stop`);
    return response.data;
  },

  getStatus: async (id: string): Promise<EnvironmentStatus> => {
    const response: AxiosResponse<EnvironmentStatus> = await api.get(`/environments/${id}/status`);
    return response.data;
  },

  getLogs: async (id: string): Promise<any> => {
    const response: AxiosResponse<any> = await api.get(`/environments/${id}/logs`);
    return response.data;
  },

  deploy: async (id: string, data: DeploymentRequest): Promise<{ message: string; branch?: string; commitSha?: string }> => {
    const response: AxiosResponse<{ message: string; branch?: string; commitSha?: string }> = await api.post(
      `/environments/${id}/deploy`,
      data
    );
    return response.data;
  },
};

// Dashboard API
export const dashboardAPI = {
  getStats: async (): Promise<DashboardStats> => {
    // For now, simulate dashboard stats since we don't have a dedicated endpoint
    const environmentsResponse = await environmentAPI.list({ limit: 100 });
    const environments = environmentsResponse.environments;
    
    const stats: DashboardStats = {
      totalEnvironments: environments.length,
      activeEnvironments: environments.filter(env => env.status === 'active').length,
      failedEnvironments: environments.filter(env => env.status === 'failed').length,
      totalCost: environments.reduce((sum, env) => sum + (env.metrics?.cost || 0), 0),
      environmentsByType: environments.reduce((acc, env) => {
        acc[env.type] = (acc[env.type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      environmentsByStatus: environments.reduce((acc, env) => {
        acc[env.status] = (acc[env.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      recentActivity: environments
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 10)
        .map(env => ({
          id: env._id,
          type: env.status === 'active' ? 'created' : 'failed' as any,
          environment: env.name,
          timestamp: env.updatedAt,
          user: env.creator,
        })),
    };
    
    return stats;
  },
};

// GitHub API (proxied through backend)
export const githubAPI = {
  getBranches: async (repository: string): Promise<GitHubBranch[]> => {
    // This would need to be implemented in the backend
    // For now, return mock data
    return [
      { name: 'main', sha: 'abc123', protected: true },
      { name: 'develop', sha: 'def456', protected: false },
      { name: 'feature/new-ui', sha: 'ghi789', protected: false },
    ];
  },

  getCommits: async (repository: string, branch: string): Promise<GitHubCommit[]> => {
    // This would need to be implemented in the backend
    // For now, return mock data
    return [
      {
        sha: 'abc123',
        message: 'Fix authentication bug',
        author: 'John Doe',
        date: new Date().toISOString(),
        url: `https://github.com/${repository}/commit/abc123`,
      },
      {
        sha: 'def456',
        message: 'Add new dashboard features',
        author: 'Jane Smith',
        date: new Date(Date.now() - 3600000).toISOString(),
        url: `https://github.com/${repository}/commit/def456`,
      },
    ];
  },
};

export default api;