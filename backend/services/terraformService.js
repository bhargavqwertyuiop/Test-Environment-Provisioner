const { exec } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const logger = require('../config/logger');

class TerraformService {
  constructor() {
    this.terraformDir = path.join(__dirname, '../../terraform');
    this.workspacePrefix = 'env-';
  }

  async createEnvironment(environmentConfig) {
    const { name, type, infrastructure, branch, repository } = environmentConfig;
    const workspaceName = `${this.workspacePrefix}${name}`;
    
    try {
      logger.info(`Creating Terraform workspace: ${workspaceName}`);
      
      // Create workspace-specific directory
      const workspaceDir = path.join(this.terraformDir, 'environments', workspaceName);
      await fs.mkdir(workspaceDir, { recursive: true });
      
      // Generate Terraform configuration
      const tfConfig = this.generateTerraformConfig(environmentConfig);
      await fs.writeFile(path.join(workspaceDir, 'main.tf'), tfConfig);
      
      // Generate variables file
      const tfVars = this.generateTerraformVars(environmentConfig);
      await fs.writeFile(path.join(workspaceDir, 'terraform.tfvars'), tfVars);
      
      // Initialize Terraform
      await this.execTerraform('init', workspaceDir);
      
      // Create workspace
      await this.execTerraform(`workspace new ${workspaceName}`, workspaceDir);
      
      // Plan and apply
      const planOutput = await this.execTerraform('plan -out=tfplan', workspaceDir);
      const applyOutput = await this.execTerraform('apply tfplan', workspaceDir);
      
      // Get outputs
      const outputs = await this.getTerraformOutputs(workspaceDir);
      
      logger.info(`Environment ${name} created successfully`);
      return {
        success: true,
        workspace: workspaceName,
        outputs,
        planOutput,
        applyOutput
      };
      
    } catch (error) {
      logger.error(`Failed to create environment ${name}:`, error);
      throw error;
    }
  }

  async destroyEnvironment(environmentName) {
    const workspaceName = `${this.workspacePrefix}${environmentName}`;
    const workspaceDir = path.join(this.terraformDir, 'environments', workspaceName);
    
    try {
      logger.info(`Destroying environment: ${environmentName}`);
      
      // Select workspace and destroy
      await this.execTerraform(`workspace select ${workspaceName}`, workspaceDir);
      const destroyOutput = await this.execTerraform('destroy -auto-approve', workspaceDir);
      
      // Clean up workspace
      await this.execTerraform('workspace select default', workspaceDir);
      await this.execTerraform(`workspace delete ${workspaceName}`, workspaceDir);
      
      // Remove workspace directory
      await fs.rmdir(workspaceDir, { recursive: true });
      
      logger.info(`Environment ${environmentName} destroyed successfully`);
      return {
        success: true,
        destroyOutput
      };
      
    } catch (error) {
      logger.error(`Failed to destroy environment ${environmentName}:`, error);
      throw error;
    }
  }

  async getEnvironmentStatus(environmentName) {
    const workspaceName = `${this.workspacePrefix}${environmentName}`;
    const workspaceDir = path.join(this.terraformDir, 'environments', workspaceName);
    
    try {
      const stateOutput = await this.execTerraform('show -json', workspaceDir);
      const state = JSON.parse(stateOutput);
      
      return {
        resources: state.values?.root_module?.resources || [],
        outputs: state.values?.outputs || {}
      };
    } catch (error) {
      logger.error(`Failed to get status for environment ${environmentName}:`, error);
      return null;
    }
  }

  generateTerraformConfig(config) {
    const { infrastructure, name, type } = config;
    
    switch (infrastructure.provider) {
      case 'aws':
        return this.generateAWSConfig(config);
      case 'azure':
        return this.generateAzureConfig(config);
      case 'gcp':
        return this.generateGCPConfig(config);
      case 'docker':
        return this.generateDockerConfig(config);
      default:
        throw new Error(`Unsupported provider: ${infrastructure.provider}`);
    }
  }

  generateAWSConfig(config) {
    return `
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

# VPC
resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true
  
  tags = {
    Name        = "\${var.environment_name}-vpc"
    Environment = var.environment_type
    ManagedBy   = "terraform"
  }
}

# Internet Gateway
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  
  tags = {
    Name = "\${var.environment_name}-igw"
  }
}

# Public Subnet
resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.1.0/24"
  availability_zone       = data.aws_availability_zones.available.names[0]
  map_public_ip_on_launch = true
  
  tags = {
    Name = "\${var.environment_name}-public-subnet"
  }
}

# Route Table
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
  
  tags = {
    Name = "\${var.environment_name}-public-rt"
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# Security Group
resource "aws_security_group" "web" {
  name_prefix = "\${var.environment_name}-web"
  vpc_id      = aws_vpc.main.id
  
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  
  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
  
  tags = {
    Name = "\${var.environment_name}-sg"
  }
}

# EC2 Instance
resource "aws_instance" "web" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.web.id]
  
  user_data = base64encode(templatefile("\${path.module}/user_data.sh", {
    environment_name = var.environment_name
    branch          = var.branch
    repository      = var.repository
  }))
  
  tags = {
    Name        = "\${var.environment_name}-instance"
    Environment = var.environment_type
  }
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"]
  
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-focal-20.04-amd64-server-*"]
  }
}

# Outputs
output "instance_public_ip" {
  value = aws_instance.web.public_ip
}

output "instance_public_dns" {
  value = aws_instance.web.public_dns
}

output "environment_url" {
  value = "http://\${aws_instance.web.public_dns}"
}
`;
  }

  generateDockerConfig(config) {
    return `
terraform {
  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 3.0"
    }
  }
}

provider "docker" {}

# Docker network
resource "docker_network" "app_network" {
  name = "\${var.environment_name}-network"
}

# Application container
resource "docker_container" "app" {
  image = var.docker_image
  name  = "\${var.environment_name}-app"
  
  ports {
    internal = 3000
    external = var.app_port
  }
  
  networks_advanced {
    name = docker_network.app_network.name
  }
  
  env = [
    "NODE_ENV=\${var.environment_type}",
    "BRANCH=\${var.branch}",
    "REPOSITORY=\${var.repository}"
  ]
  
  labels {
    label = "environment"
    value = var.environment_name
  }
}

# Database container (if needed)
resource "docker_container" "db" {
  count = var.include_database ? 1 : 0
  image = "postgres:13"
  name  = "\${var.environment_name}-db"
  
  ports {
    internal = 5432
    external = var.db_port
  }
  
  networks_advanced {
    name = docker_network.app_network.name
  }
  
  env = [
    "POSTGRES_DB=testdb",
    "POSTGRES_USER=testuser",
    "POSTGRES_PASSWORD=testpass"
  ]
}

# Outputs
output "app_url" {
  value = "http://localhost:\${var.app_port}"
}

output "database_url" {
  value = var.include_database ? "postgresql://testuser:testpass@localhost:\${var.db_port}/testdb" : null
}
`;
  }

  generateTerraformVars(config) {
    const { name, type, infrastructure, branch, repository } = config;
    
    let vars = `
environment_name = "${name}"
environment_type = "${type}"
branch = "${branch}"
repository = "${repository}"
`;

    switch (infrastructure.provider) {
      case 'aws':
        vars += `
aws_region = "${infrastructure.region || 'us-east-1'}"
instance_type = "${infrastructure.resources?.cpu || 't3.micro'}"
`;
        break;
      case 'docker':
        vars += `
docker_image = "${infrastructure.image || 'node:16-alpine'}"
app_port = ${infrastructure.appPort || 3000}
db_port = ${infrastructure.dbPort || 5432}
include_database = ${infrastructure.includeDatabase || false}
`;
        break;
    }

    return vars;
  }

  async getTerraformOutputs(workspaceDir) {
    try {
      const outputJson = await this.execTerraform('output -json', workspaceDir);
      return JSON.parse(outputJson);
    } catch (error) {
      logger.warn('Failed to get Terraform outputs:', error.message);
      return {};
    }
  }

  async execTerraform(command, workingDir) {
    return new Promise((resolve, reject) => {
      exec(`terraform ${command}`, { cwd: workingDir }, (error, stdout, stderr) => {
        if (error) {
          logger.error(`Terraform command failed: ${command}`, { error: error.message, stderr });
          reject(new Error(`Terraform command failed: ${error.message}\n${stderr}`));
        } else {
          resolve(stdout);
        }
      });
    });
  }
}

module.exports = new TerraformService();