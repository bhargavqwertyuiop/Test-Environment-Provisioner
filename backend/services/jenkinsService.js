const axios = require('axios');
const logger = require('../config/logger');

class JenkinsService {
  constructor() {
    this.baseUrl = process.env.JENKINS_URL || 'http://localhost:8080';
    this.username = process.env.JENKINS_USERNAME;
    this.apiToken = process.env.JENKINS_API_TOKEN;
  }

  getAuthHeader() {
    if (this.username && this.apiToken) {
      const auth = Buffer.from(`${this.username}:${this.apiToken}`).toString('base64');
      return `Basic ${auth}`;
    }
    return null;
  }

  async triggerBuild(jobName, parameters = {}) {
    try {
      const auth = this.getAuthHeader();
      if (!auth) {
        throw new Error('Jenkins authentication not configured');
      }

      const url = Object.keys(parameters).length > 0 
        ? `${this.baseUrl}/job/${jobName}/buildWithParameters`
        : `${this.baseUrl}/job/${jobName}/build`;

      const config = {
        headers: {
          'Authorization': auth,
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      };

      let data = '';
      if (Object.keys(parameters).length > 0) {
        data = new URLSearchParams(parameters).toString();
      }

      const response = await axios.post(url, data, config);
      
      logger.info(`Jenkins build triggered for job: ${jobName}`);
      return {
        success: true,
        location: response.headers.location,
        queueId: this.extractQueueId(response.headers.location)
      };
    } catch (error) {
      logger.error(`Failed to trigger Jenkins build for ${jobName}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async getBuildStatus(jobName, buildNumber) {
    try {
      const auth = this.getAuthHeader();
      if (!auth) {
        throw new Error('Jenkins authentication not configured');
      }

      const response = await axios.get(
        `${this.baseUrl}/job/${jobName}/${buildNumber}/api/json`,
        {
          headers: {
            'Authorization': auth
          }
        }
      );

      const build = response.data;
      return {
        number: build.number,
        result: build.result,
        building: build.building,
        duration: build.duration,
        timestamp: build.timestamp,
        url: build.url,
        description: build.description
      };
    } catch (error) {
      logger.error(`Failed to get build status for ${jobName}/${buildNumber}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async getJobInfo(jobName) {
    try {
      const auth = this.getAuthHeader();
      if (!auth) {
        throw new Error('Jenkins authentication not configured');
      }

      const response = await axios.get(
        `${this.baseUrl}/job/${jobName}/api/json`,
        {
          headers: {
            'Authorization': auth
          }
        }
      );

      const job = response.data;
      return {
        name: job.name,
        url: job.url,
        buildable: job.buildable,
        lastBuild: job.lastBuild,
        lastSuccessfulBuild: job.lastSuccessfulBuild,
        lastFailedBuild: job.lastFailedBuild,
        builds: job.builds?.slice(0, 10) || [] // Last 10 builds
      };
    } catch (error) {
      logger.error(`Failed to get job info for ${jobName}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async createJob(jobName, jobConfig) {
    try {
      const auth = this.getAuthHeader();
      if (!auth) {
        throw new Error('Jenkins authentication not configured');
      }

      const response = await axios.post(
        `${this.baseUrl}/createItem?name=${encodeURIComponent(jobName)}`,
        jobConfig,
        {
          headers: {
            'Authorization': auth,
            'Content-Type': 'application/xml'
          }
        }
      );

      logger.info(`Jenkins job created: ${jobName}`);
      return { success: true, jobName };
    } catch (error) {
      logger.error(`Failed to create Jenkins job ${jobName}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async deleteJob(jobName) {
    try {
      const auth = this.getAuthHeader();
      if (!auth) {
        throw new Error('Jenkins authentication not configured');
      }

      await axios.post(
        `${this.baseUrl}/job/${jobName}/doDelete`,
        {},
        {
          headers: {
            'Authorization': auth
          }
        }
      );

      logger.info(`Jenkins job deleted: ${jobName}`);
      return { success: true };
    } catch (error) {
      logger.error(`Failed to delete Jenkins job ${jobName}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async getConsoleOutput(jobName, buildNumber) {
    try {
      const auth = this.getAuthHeader();
      if (!auth) {
        throw new Error('Jenkins authentication not configured');
      }

      const response = await axios.get(
        `${this.baseUrl}/job/${jobName}/${buildNumber}/consoleText`,
        {
          headers: {
            'Authorization': auth
          }
        }
      );

      return response.data;
    } catch (error) {
      logger.error(`Failed to get console output for ${jobName}/${buildNumber}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async waitForBuildCompletion(jobName, buildNumber, timeout = 300000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        const status = await this.getBuildStatus(jobName, buildNumber);
        
        if (!status.building) {
          return status;
        }
        
        // Wait 5 seconds before checking again
        await new Promise(resolve => setTimeout(resolve, 5000));
      } catch (error) {
        if (error.response?.status === 404) {
          // Build not found yet, continue waiting
          await new Promise(resolve => setTimeout(resolve, 2000));
          continue;
        }
        throw error;
      }
    }
    
    throw new Error(`Build ${jobName}/${buildNumber} did not complete within timeout`);
  }

  generateJobConfig(environmentConfig) {
    const { name, repository, branch, infrastructure } = environmentConfig;
    
    return `<?xml version='1.1' encoding='UTF-8'?>
<project>
  <description>Auto-generated job for environment: ${name}</description>
  <keepDependencies>false</keepDependencies>
  <properties>
    <hudson.model.ParametersDefinitionProperty>
      <parameterDefinitions>
        <hudson.model.StringParameterDefinition>
          <name>ENVIRONMENT</name>
          <defaultValue>${name}</defaultValue>
          <description>Environment name</description>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>BRANCH</name>
          <defaultValue>${branch}</defaultValue>
          <description>Git branch to deploy</description>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>COMMIT_SHA</name>
          <defaultValue></defaultValue>
          <description>Specific commit SHA (optional)</description>
        </hudson.model.StringParameterDefinition>
      </parameterDefinitions>
    </hudson.model.ParametersDefinitionProperty>
  </properties>
  <scm class="hudson.plugins.git.GitSCM">
    <configVersion>2</configVersion>
    <userRemoteConfigs>
      <hudson.plugins.git.UserRemoteConfig>
        <url>https://github.com/${repository}.git</url>
      </hudson.plugins.git.UserRemoteConfig>
    </userRemoteConfigs>
    <branches>
      <hudson.plugins.git.BranchSpec>
        <name>*/$BRANCH</name>
      </hudson.plugins.git.BranchSpec>
    </branches>
    <doGenerateSubmoduleConfigurations>false</doGenerateSubmoduleConfigurations>
  </scm>
  <builders>
    <hudson.tasks.Shell>
      <command>
# Deploy environment using Terraform
echo "Deploying environment: $ENVIRONMENT"
echo "Branch: $BRANCH"
echo "Infrastructure: ${infrastructure.provider}"

# Add your deployment commands here
# Example for Terraform:
cd terraform/environments/$ENVIRONMENT
terraform init
terraform plan -var="environment_name=$ENVIRONMENT" -var="branch=$BRANCH"
terraform apply -auto-approve -var="environment_name=$ENVIRONMENT" -var="branch=$BRANCH"
      </command>
    </hudson.tasks.Shell>
  </builders>
  <publishers>
    <hudson.plugins.ws__cleanup.WsCleanup plugin="ws-cleanup"/>
  </publishers>
  <buildWrappers/>
</project>`;
  }

  extractQueueId(location) {
    if (!location) return null;
    const match = location.match(/queue\/item\/(\d+)/);
    return match ? parseInt(match[1]) : null;
  }
}

module.exports = new JenkinsService();