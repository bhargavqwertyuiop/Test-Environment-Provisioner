const Environment = require('../models/Environment');
const terraformService = require('../services/terraformService');
const githubService = require('../services/githubService');
const jenkinsService = require('../services/jenkinsService');
const logger = require('../config/logger');

class EnvironmentController {
  // GET /api/environments
  async listEnvironments(req, res) {
    try {
      const { page = 1, limit = 10, status, type, creator } = req.query;
      const filter = {};
      
      if (status) filter.status = status;
      if (type) filter.type = type;
      if (creator) filter.creator = creator;
      
      const environments = await Environment.find(filter)
        .limit(limit * 1)
        .skip((page - 1) * limit)
        .sort({ createdAt: -1 });
      
      const total = await Environment.countDocuments(filter);
      
      res.json({
        environments,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
        total
      });
    } catch (error) {
      logger.error('Error listing environments:', error);
      res.status(500).json({ message: 'Failed to list environments' });
    }
  }

  // GET /api/environments/:id
  async getEnvironment(req, res) {
    try {
      const environment = await Environment.findById(req.params.id);
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }
      res.json(environment);
    } catch (error) {
      logger.error('Error getting environment:', error);
      res.status(500).json({ message: 'Failed to get environment' });
    }
  }

  // POST /api/environments
  async createEnvironment(req, res) {
    try {
      const environmentData = {
        ...req.body,
        creator: req.user.username,
        status: 'creating'
      };

      // Create environment record
      const environment = new Environment(environmentData);
      await environment.save();

      // Start infrastructure provisioning in background
      this.provisionInfrastructure(environment._id, environmentData)
        .catch(error => {
          logger.error(`Failed to provision environment ${environment._id}:`, error);
          Environment.findByIdAndUpdate(environment._id, { status: 'failed' }).exec();
        });

      res.status(201).json(environment);
    } catch (error) {
      logger.error('Error creating environment:', error);
      res.status(500).json({ message: 'Failed to create environment' });
    }
  }

  // PUT /api/environments/:id
  async updateEnvironment(req, res) {
    try {
      const { autoDestroy, description, tags } = req.body;
      const updateData = {};
      
      if (autoDestroy !== undefined) updateData.autoDestroy = autoDestroy;
      if (description !== undefined) updateData.description = description;
      if (tags !== undefined) updateData.tags = tags;

      const environment = await Environment.findByIdAndUpdate(
        req.params.id,
        updateData,
        { new: true }
      );

      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      res.json(environment);
    } catch (error) {
      logger.error('Error updating environment:', error);
      res.status(500).json({ message: 'Failed to update environment' });
    }
  }

  // DELETE /api/environments/:id
  async destroyEnvironment(req, res) {
    try {
      const environment = await Environment.findById(req.params.id);
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      // Update status to destroying
      await Environment.findByIdAndUpdate(req.params.id, { status: 'destroying' });

      // Start destruction process in background
      this.destroyInfrastructure(req.params.id)
        .catch(error => {
          logger.error(`Failed to destroy environment ${req.params.id}:`, error);
        });

      res.json({ message: 'Environment destruction started' });
    } catch (error) {
      logger.error('Error destroying environment:', error);
      res.status(500).json({ message: 'Failed to destroy environment' });
    }
  }

  // POST /api/environments/:id/start
  async startEnvironment(req, res) {
    try {
      const environment = await Environment.findById(req.params.id);
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      if (environment.status !== 'stopped') {
        return res.status(400).json({ message: 'Environment is not in stopped state' });
      }

      await Environment.findByIdAndUpdate(req.params.id, { status: 'creating' });

      // Restart infrastructure
      this.provisionInfrastructure(req.params.id, environment)
        .catch(error => {
          logger.error(`Failed to start environment ${req.params.id}:`, error);
          Environment.findByIdAndUpdate(req.params.id, { status: 'failed' }).exec();
        });

      res.json({ message: 'Environment start initiated' });
    } catch (error) {
      logger.error('Error starting environment:', error);
      res.status(500).json({ message: 'Failed to start environment' });
    }
  }

  // POST /api/environments/:id/stop
  async stopEnvironment(req, res) {
    try {
      const environment = await Environment.findById(req.params.id);
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      if (environment.status !== 'active') {
        return res.status(400).json({ message: 'Environment is not in active state' });
      }

      // For Docker environments, stop containers without destroying
      if (environment.infrastructure.provider === 'docker') {
        // Stop containers but keep configuration
        await Environment.findByIdAndUpdate(req.params.id, { status: 'stopped' });
        res.json({ message: 'Environment stopped' });
      } else {
        // For cloud providers, we need to destroy to save costs
        await this.destroyEnvironment(req, res);
      }
    } catch (error) {
      logger.error('Error stopping environment:', error);
      res.status(500).json({ message: 'Failed to stop environment' });
    }
  }

  // GET /api/environments/:id/status
  async getEnvironmentStatus(req, res) {
    try {
      const environment = await Environment.findById(req.params.id);
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      // Get real-time status from Terraform
      const terraformStatus = await terraformService.getEnvironmentStatus(environment.name);
      
      res.json({
        environment: environment.status,
        infrastructure: terraformStatus,
        lastUpdated: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Error getting environment status:', error);
      res.status(500).json({ message: 'Failed to get environment status' });
    }
  }

  // GET /api/environments/:id/logs
  async getEnvironmentLogs(req, res) {
    try {
      const environment = await Environment.findById(req.params.id);
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      // Get logs from various sources
      const logs = {
        terraform: await this.getTerraformLogs(environment.name),
        application: await this.getApplicationLogs(environment),
        deployment: await this.getDeploymentLogs(environment)
      };

      res.json(logs);
    } catch (error) {
      logger.error('Error getting environment logs:', error);
      res.status(500).json({ message: 'Failed to get environment logs' });
    }
  }

  // POST /api/environments/:id/deploy
  async deployEnvironment(req, res) {
    try {
      const { branch, commitSha } = req.body;
      const environment = await Environment.findById(req.params.id);
      
      if (!environment) {
        return res.status(404).json({ message: 'Environment not found' });
      }

      // Update environment with new deployment info
      const updateData = {
        'deploymentInfo.commitSha': commitSha,
        'deploymentInfo.deployedAt': new Date()
      };
      
      if (branch) {
        environment.branch = branch;
        updateData.branch = branch;
      }

      await Environment.findByIdAndUpdate(req.params.id, updateData);

      // Trigger deployment through GitHub Actions or Jenkins
      if (environment.deploymentInfo.githubRunId) {
        await githubService.triggerDeployment(environment.repository, branch || environment.branch, environment.name);
      } else if (environment.deploymentInfo.jenkinsJobId) {
        await jenkinsService.triggerBuild(environment.deploymentInfo.jenkinsJobId, {
          BRANCH: branch || environment.branch,
          ENVIRONMENT: environment.name,
          COMMIT_SHA: commitSha
        });
      }

      res.json({ message: 'Deployment triggered', branch: branch || environment.branch, commitSha });
    } catch (error) {
      logger.error('Error deploying environment:', error);
      res.status(500).json({ message: 'Failed to deploy environment' });
    }
  }

  // Private methods for infrastructure management
  async provisionInfrastructure(environmentId, environmentData) {
    try {
      logger.info(`Provisioning infrastructure for environment ${environmentId}`);
      
      const result = await terraformService.createEnvironment(environmentData);
      
      // Update environment with infrastructure details
      await Environment.findByIdAndUpdate(environmentId, {
        status: 'active',
        'terraformState.workspace': result.workspace,
        'terraformState.lastApplied': new Date(),
        endpoints: this.extractEndpoints(result.outputs),
        'metrics.lastAccessed': new Date()
      });

      logger.info(`Environment ${environmentId} provisioned successfully`);
    } catch (error) {
      logger.error(`Failed to provision environment ${environmentId}:`, error);
      await Environment.findByIdAndUpdate(environmentId, { status: 'failed' });
      throw error;
    }
  }

  async destroyInfrastructure(environmentId) {
    try {
      const environment = await Environment.findById(environmentId);
      
      logger.info(`Destroying infrastructure for environment ${environmentId}`);
      
      await terraformService.destroyEnvironment(environment.name);
      
      // Remove environment record
      await Environment.findByIdAndDelete(environmentId);
      
      logger.info(`Environment ${environmentId} destroyed successfully`);
    } catch (error) {
      logger.error(`Failed to destroy environment ${environmentId}:`, error);
      throw error;
    }
  }

  extractEndpoints(terraformOutputs) {
    const endpoints = [];
    
    if (terraformOutputs.environment_url) {
      endpoints.push({
        name: 'Application',
        url: terraformOutputs.environment_url.value,
        type: 'web'
      });
    }
    
    if (terraformOutputs.database_url) {
      endpoints.push({
        name: 'Database',
        url: terraformOutputs.database_url.value,
        type: 'database'
      });
    }

    if (terraformOutputs.app_url) {
      endpoints.push({
        name: 'Application',
        url: terraformOutputs.app_url.value,
        type: 'web'
      });
    }
    
    return endpoints;
  }

  async getTerraformLogs(environmentName) {
    // Implementation would depend on log storage solution
    return { message: 'Terraform logs would be retrieved from log storage' };
  }

  async getApplicationLogs(environment) {
    // Implementation would depend on log aggregation solution
    return { message: 'Application logs would be retrieved from log aggregation service' };
  }

  async getDeploymentLogs(environment) {
    // Get logs from GitHub Actions or Jenkins
    return { message: 'Deployment logs would be retrieved from CI/CD service' };
  }
}

module.exports = new EnvironmentController();