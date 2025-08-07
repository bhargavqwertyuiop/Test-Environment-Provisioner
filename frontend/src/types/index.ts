export interface User {
  id: number;
  username: string;
  role: 'admin' | 'developer';
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Environment {
  _id: string;
  name: string;
  description?: string;
  status: 'creating' | 'active' | 'destroying' | 'failed' | 'stopped';
  type: 'development' | 'staging' | 'testing' | 'demo';
  branch: string;
  repository: string;
  infrastructure: {
    provider: 'aws' | 'azure' | 'gcp' | 'docker';
    region?: string;
    resources?: {
      cpu?: string;
      memory?: string;
      storage?: string;
    };
    image?: string;
    appPort?: number;
    dbPort?: number;
    includeDatabase?: boolean;
  };
  endpoints: Array<{
    name: string;
    url: string;
    type: 'web' | 'api' | 'database' | 'other';
  }>;
  creator: string;
  team?: string;
  tags: string[];
  autoDestroy: {
    enabled: boolean;
    after: number; // hours
  };
  terraformState?: {
    workspace: string;
    stateFile?: string;
    lastApplied?: string;
  };
  deploymentInfo?: {
    githubRunId?: string;
    jenkinsJobId?: string;
    commitSha?: string;
    deployedAt?: string;
  };
  metrics?: {
    cost?: number;
    uptime?: number;
    lastAccessed?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreateEnvironmentRequest {
  name: string;
  description?: string;
  type: 'development' | 'staging' | 'testing' | 'demo';
  branch: string;
  repository: string;
  infrastructure: {
    provider: 'aws' | 'azure' | 'gcp' | 'docker';
    region?: string;
    resources?: {
      cpu?: string;
      memory?: string;
      storage?: string;
    };
    image?: string;
    appPort?: number;
    dbPort?: number;
    includeDatabase?: boolean;
  };
  team?: string;
  tags?: string[];
  autoDestroy?: {
    enabled: boolean;
    after: number;
  };
}

export interface EnvironmentListResponse {
  environments: Environment[];
  totalPages: number;
  currentPage: number;
  total: number;
}

export interface EnvironmentStatus {
  environment: string;
  infrastructure: {
    resources: any[];
    outputs: Record<string, any>;
  };
  lastUpdated: string;
}

export interface DeploymentRequest {
  branch?: string;
  commitSha?: string;
}

export interface ApiError {
  message: string;
  details?: string[];
}

export interface GitHubBranch {
  name: string;
  sha: string;
  protected: boolean;
}

export interface GitHubCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export interface DashboardStats {
  totalEnvironments: number;
  activeEnvironments: number;
  failedEnvironments: number;
  totalCost: number;
  environmentsByType: Record<string, number>;
  environmentsByStatus: Record<string, number>;
  recentActivity: Array<{
    id: string;
    type: 'created' | 'destroyed' | 'deployed' | 'failed';
    environment: string;
    timestamp: string;
    user: string;
  }>;
}