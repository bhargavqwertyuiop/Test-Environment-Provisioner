const axios = require('axios');
const logger = require('../config/logger');

class GitHubService {
  constructor() {
    this.baseUrl = 'https://api.github.com';
    this.token = process.env.GITHUB_TOKEN;
  }

  async triggerDeployment(repository, branch, environmentName) {
    try {
      const [owner, repo] = repository.split('/');
      
      const response = await axios.post(
        `${this.baseUrl}/repos/${owner}/${repo}/actions/workflows/deploy.yml/dispatches`,
        {
          ref: branch,
          inputs: {
            environment: environmentName,
            branch: branch
          }
        },
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      logger.info(`GitHub deployment triggered for ${repository}:${branch} -> ${environmentName}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to trigger GitHub deployment:', error.response?.data || error.message);
      throw error;
    }
  }

  async getWorkflowRuns(repository, workflowId) {
    try {
      const [owner, repo] = repository.split('/');
      
      const response = await axios.get(
        `${this.baseUrl}/repos/${owner}/${repo}/actions/workflows/${workflowId}/runs`,
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      return response.data.workflow_runs;
    } catch (error) {
      logger.error('Failed to get workflow runs:', error.response?.data || error.message);
      throw error;
    }
  }

  async getBranches(repository) {
    try {
      const [owner, repo] = repository.split('/');
      
      const response = await axios.get(
        `${this.baseUrl}/repos/${owner}/${repo}/branches`,
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      return response.data.map(branch => ({
        name: branch.name,
        sha: branch.commit.sha,
        protected: branch.protected
      }));
    } catch (error) {
      logger.error('Failed to get branches:', error.response?.data || error.message);
      throw error;
    }
  }

  async getCommits(repository, branch, limit = 10) {
    try {
      const [owner, repo] = repository.split('/');
      
      const response = await axios.get(
        `${this.baseUrl}/repos/${owner}/${repo}/commits`,
        {
          params: {
            sha: branch,
            per_page: limit
          },
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      return response.data.map(commit => ({
        sha: commit.sha,
        message: commit.commit.message,
        author: commit.commit.author.name,
        date: commit.commit.author.date,
        url: commit.html_url
      }));
    } catch (error) {
      logger.error('Failed to get commits:', error.response?.data || error.message);
      throw error;
    }
  }

  async createWebhook(repository, webhookUrl) {
    try {
      const [owner, repo] = repository.split('/');
      
      const response = await axios.post(
        `${this.baseUrl}/repos/${owner}/${repo}/hooks`,
        {
          name: 'web',
          active: true,
          events: ['push', 'pull_request', 'workflow_run'],
          config: {
            url: webhookUrl,
            content_type: 'json',
            insecure_ssl: '0'
          }
        },
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      logger.info(`GitHub webhook created for ${repository}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to create GitHub webhook:', error.response?.data || error.message);
      throw error;
    }
  }

  async validateRepository(repository) {
    try {
      const [owner, repo] = repository.split('/');
      
      const response = await axios.get(
        `${this.baseUrl}/repos/${owner}/${repo}`,
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      return {
        exists: true,
        name: response.data.full_name,
        defaultBranch: response.data.default_branch,
        private: response.data.private,
        description: response.data.description
      };
    } catch (error) {
      if (error.response?.status === 404) {
        return { exists: false };
      }
      logger.error('Failed to validate repository:', error.response?.data || error.message);
      throw error;
    }
  }
}

module.exports = new GitHubService();