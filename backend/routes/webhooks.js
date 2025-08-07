const express = require('express');
const router = express.Router();
const Environment = require('../models/Environment');
const logger = require('../config/logger');

// GitHub webhook endpoint
router.post('/github', async (req, res) => {
  try {
    const event = req.headers['x-github-event'];
    const payload = req.body;

    logger.info(`Received GitHub webhook: ${event}`);

    switch (event) {
      case 'push':
        await handleGitHubPush(payload);
        break;
      case 'pull_request':
        await handleGitHubPullRequest(payload);
        break;
      case 'workflow_run':
        await handleGitHubWorkflowRun(payload);
        break;
      default:
        logger.info(`Unhandled GitHub event: ${event}`);
    }

    res.status(200).json({ message: 'Webhook received' });
  } catch (error) {
    logger.error('Error handling GitHub webhook:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

// Jenkins webhook endpoint
router.post('/jenkins', async (req, res) => {
  try {
    const { build, job } = req.body;
    
    logger.info(`Received Jenkins webhook for job: ${job.name}`);

    // Update environment deployment info
    const environmentName = extractEnvironmentFromJobName(job.name);
    if (environmentName) {
      await Environment.findOneAndUpdate(
        { name: environmentName },
        {
          'deploymentInfo.jenkinsJobId': job.name,
          'deploymentInfo.deployedAt': new Date(build.timestamp)
        }
      );
    }

    res.status(200).json({ message: 'Jenkins webhook received' });
  } catch (error) {
    logger.error('Error handling Jenkins webhook:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
});

async function handleGitHubPush(payload) {
  const { repository, ref, head_commit } = payload;
  const branch = ref.replace('refs/heads/', '');
  
  // Find environments using this repository and branch
  const environments = await Environment.find({
    repository: repository.full_name,
    branch: branch,
    status: 'active'
  });

  // Trigger re-deployment for matching environments
  for (const env of environments) {
    logger.info(`Triggering redeploy for environment ${env.name} due to push to ${branch}`);
    
    await Environment.findByIdAndUpdate(env._id, {
      'deploymentInfo.commitSha': head_commit.id,
      'deploymentInfo.deployedAt': new Date()
    });

    // Here you would trigger the actual deployment process
    // This could be through GitHub Actions, Jenkins, or direct Terraform apply
  }
}

async function handleGitHubPullRequest(payload) {
  const { action, pull_request, repository } = payload;
  
  if (action === 'opened' || action === 'synchronize') {
    const branchName = pull_request.head.ref;
    const prNumber = pull_request.number;
    
    // Check if auto-environment creation is enabled for this repo
    // This could be configured per repository
    const shouldCreateEnvironment = await shouldAutoCreateEnvironment(repository.full_name);
    
    if (shouldCreateEnvironment) {
      logger.info(`Auto-creating environment for PR #${prNumber}`);
      
      // Create a new environment for the PR branch
      const environmentData = {
        name: `pr-${prNumber}-${branchName}`,
        description: `Auto-created for PR #${prNumber}: ${pull_request.title}`,
        type: 'testing',
        branch: branchName,
        repository: repository.full_name,
        creator: 'system',
        infrastructure: {
          provider: 'docker', // Use Docker for PR environments for faster startup
          image: 'node:16-alpine',
          appPort: 3000 + prNumber, // Dynamic port assignment
          includeDatabase: false
        },
        autoDestroy: {
          enabled: true,
          after: 24 // Auto-destroy after 24 hours
        },
        tags: ['pr', `pr-${prNumber}`]
      };
      
      const environment = new Environment(environmentData);
      await environment.save();
      
      // The environment controller would handle the actual provisioning
    }
  } else if (action === 'closed') {
    // Clean up PR environment when PR is closed
    const prNumber = pull_request.number;
    const prEnvironments = await Environment.find({
      name: { $regex: `^pr-${prNumber}-` }
    });
    
    for (const env of prEnvironments) {
      logger.info(`Cleaning up PR environment ${env.name}`);
      await Environment.findByIdAndUpdate(env._id, { status: 'destroying' });
      // Trigger actual destruction process
    }
  }
}

async function handleGitHubWorkflowRun(payload) {
  const { workflow_run, repository } = payload;
  
  if (workflow_run.conclusion === 'success') {
    // Update deployment info for environments
    const environmentName = extractEnvironmentFromWorkflow(workflow_run);
    
    if (environmentName) {
      await Environment.findOneAndUpdate(
        { name: environmentName },
        {
          'deploymentInfo.githubRunId': workflow_run.id,
          'deploymentInfo.deployedAt': new Date(workflow_run.updated_at)
        }
      );
    }
  }
}

async function shouldAutoCreateEnvironment(repositoryName) {
  // This could be configured in a database or config file
  // For now, return true for demo purposes
  return true;
}

function extractEnvironmentFromJobName(jobName) {
  // Extract environment name from Jenkins job name
  // Expected format: "deploy-environment-{env-name}" or similar
  const match = jobName.match(/deploy-environment-(.+)/);
  return match ? match[1] : null;
}

function extractEnvironmentFromWorkflow(workflowRun) {
  // Extract environment name from GitHub workflow
  // This could be from workflow name, branch, or custom inputs
  if (workflowRun.head_branch) {
    return workflowRun.head_branch.replace(/[^a-zA-Z0-9-]/g, '-');
  }
  return null;
}

module.exports = router;