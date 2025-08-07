# Test Environment Manager

A comprehensive web application for spinning up test environments on demand using Infrastructure as Code (IaC) with GitHub Actions and Jenkins integration.

## 🚀 Features

- **On-Demand Environment Creation**: Spin up test environments instantly using Terraform
- **Multi-Cloud Support**: Deploy to AWS, Azure, GCP, or Docker containers
- **GitHub Actions Integration**: Automatic environment creation for pull requests
- **Jenkins CI/CD**: Seamless integration with Jenkins pipelines
- **Auto-Destruction**: Automatically clean up environments to save costs
- **Environment Management**: Start, stop, and destroy environments through a web interface
- **Real-time Monitoring**: Track environment status, costs, and usage metrics
- **User Authentication**: Secure access with JWT-based authentication
- **Webhook Support**: Respond to GitHub and Jenkins webhooks
- **Modern UI**: React-based dashboard with Tailwind CSS

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React App     │    │   Express API   │    │   MongoDB       │
│   (Frontend)    │◄───┤   (Backend)     │◄───┤   (Database)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │   Terraform     │
                       │   (IaC Engine)  │
                       └─────────────────┘
                                │
                    ┌───────────┼───────────┐
                    ▼           ▼           ▼
            ┌─────────────┐ ┌─────────┐ ┌─────────┐
            │     AWS     │ │ Docker  │ │  Azure  │
            │             │ │         │ │   GCP   │
            └─────────────┘ └─────────┘ └─────────┘
```

## 📋 Prerequisites

- **Node.js** 18+ and npm
- **Docker** and Docker Compose
- **Terraform** 1.5+
- **Git**
- **MongoDB** (or use Docker Compose)
- **Cloud Provider Account** (AWS/Azure/GCP) - optional
- **GitHub Token** - for GitHub integration
- **Jenkins** - for CI/CD integration (optional)

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/test-environment-manager.git
cd test-environment-manager
```

### 2. Environment Setup

```bash
# Copy environment file
cp .env.example .env

# Edit environment variables
nano .env
```

### 3. Docker Compose (Recommended)

```bash
# Start all services
docker-compose up -d

# Start with specific profiles
docker-compose --profile development up -d
docker-compose --profile production up -d
docker-compose --profile monitoring up -d
```

### 4. Manual Setup

```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..

# Start MongoDB (if not using Docker)
mongod

# Start backend
npm run server

# Start frontend (in another terminal)
npm run client

# Or start both concurrently
npm run dev
```

## 🔧 Configuration

### Environment Variables

See `.env.example` for all available configuration options.

#### Required Settings

```env
# Database
MONGODB_URI=mongodb://localhost:27017/test-env-manager
JWT_SECRET=your-super-secret-jwt-key

# Cloud Providers (choose one or more)
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key

# GitHub Integration
GITHUB_TOKEN=github_pat_your_token_here
```

### GitHub Integration Setup

1. **Create GitHub Personal Access Token**:
   - Go to GitHub Settings → Developer settings → Personal access tokens
   - Generate token with `repo`, `workflow`, and `admin:repo_hook` scopes

2. **Set up Webhooks**:
   - Repository Settings → Webhooks → Add webhook
   - Payload URL: `https://your-domain.com/api/webhooks/github`
   - Content type: `application/json`
   - Events: `Push`, `Pull requests`, `Workflow runs`

### Jenkins Integration Setup

1. **Install Jenkins Plugins**:
   - Docker Pipeline
   - AWS Steps
   - Terraform
   - HTTP Request

2. **Configure Jenkins**:
   - Add credentials for cloud providers
   - Install Node.js and Terraform tools
   - Create pipeline jobs using `jenkins/Jenkinsfile`

## 🎯 Usage

### Web Interface

1. **Login**: Use default credentials or create new users
   - Admin: `admin` / `password`
   - Developer: `developer` / `password`

2. **Create Environment**:
   - Navigate to "Create Environment"
   - Fill in environment details
   - Select infrastructure provider
   - Submit and wait for deployment

3. **Manage Environments**:
   - View all environments in the dashboard
   - Start/stop/destroy environments
   - View logs and metrics
   - Access environment URLs

### API Usage

#### Authentication

```bash
# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password"}'

# Use returned token in subsequent requests
export TOKEN="your_jwt_token"
```

#### Create Environment

```bash
curl -X POST http://localhost:3001/api/environments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-test-env",
    "type": "testing",
    "branch": "feature/new-feature",
    "repository": "owner/repo",
    "infrastructure": {
      "provider": "docker",
      "appPort": 3000,
      "includeDatabase": false
    },
    "autoDestroy": {
      "enabled": true,
      "after": 24
    }
  }'
```

#### List Environments

```bash
curl -X GET http://localhost:3001/api/environments \
  -H "Authorization: Bearer $TOKEN"
```

### GitHub Actions Integration

The application automatically integrates with GitHub Actions:

1. **Pull Request Environments**: Automatically creates test environments for PRs
2. **Manual Deployment**: Use workflow dispatch to create custom environments
3. **Auto-Cleanup**: Destroys PR environments when PRs are closed

#### Manual Trigger

```bash
# Trigger via GitHub CLI
gh workflow run deploy.yml \
  -f environment=my-test-env \
  -f branch=main \
  -f provider=docker
```

### Jenkins Integration

Create parameterized builds in Jenkins:

```groovy
pipeline {
    agent any
    parameters {
        string(name: 'ENVIRONMENT_NAME', defaultValue: 'test-env')
        choice(name: 'PROVIDER', choices: ['docker', 'aws'])
    }
    stages {
        stage('Deploy') {
            steps {
                // Use the provided Jenkinsfile
                build job: 'deploy-environment',
                parameters: [
                    string(name: 'ENVIRONMENT_NAME', value: params.ENVIRONMENT_NAME),
                    string(name: 'PROVIDER', value: params.PROVIDER)
                ]
            }
        }
    }
}
```

## 🔧 Development

### Project Structure

```
test-environment-manager/
├── backend/                 # Express.js API server
│   ├── controllers/         # Route controllers
│   ├── models/             # MongoDB models
│   ├── routes/             # API routes
│   ├── services/           # Business logic
│   ├── middleware/         # Express middleware
│   └── config/             # Configuration files
├── frontend/               # React application
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API services
│   │   ├── contexts/       # React contexts
│   │   └── types/          # TypeScript types
├── terraform/              # Infrastructure as Code
│   ├── modules/            # Terraform modules
│   │   ├── aws/           # AWS resources
│   │   ├── azure/         # Azure resources
│   │   └── docker/        # Docker resources
│   └── environments/      # Environment-specific configs
├── .github/workflows/      # GitHub Actions
├── jenkins/               # Jenkins pipelines
└── docker/               # Docker configurations
```

### Running Tests

```bash
# Backend tests
npm test

# Frontend tests
cd frontend && npm test

# End-to-end tests
npm run test:e2e

# Test coverage
npm run test:coverage
```

### Development Commands

```bash
# Start development servers
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint

# Format code
npm run format
```

## 🚢 Deployment

### Production Deployment

1. **Using Docker Compose**:
```bash
# Production environment
docker-compose --profile production up -d
```

2. **Using Kubernetes**:
```bash
# Apply Kubernetes manifests
kubectl apply -f k8s/
```

3. **Cloud Deployment**:
   - Deploy to AWS ECS, Azure Container Instances, or Google Cloud Run
   - Use provided Terraform modules for infrastructure

### Environment Variables for Production

```env
NODE_ENV=production
MONGODB_URI=mongodb://your-production-db
JWT_SECRET=very-secure-random-string
# ... other production settings
```

## 🔒 Security

### Best Practices

1. **Environment Variables**: Never commit secrets to version control
2. **JWT Secrets**: Use long, random strings for JWT signing
3. **Database Security**: Use authentication and encryption
4. **Network Security**: Use HTTPS and proper firewall rules
5. **Access Control**: Implement proper user roles and permissions

### Security Headers

The application includes security middleware:
- Helmet.js for security headers
- CORS configuration
- Rate limiting
- Input validation with Joi

## 📊 Monitoring

### Built-in Monitoring

- **Health Checks**: `/health` endpoint for application status
- **Metrics**: Environment usage and cost tracking
- **Logging**: Structured logging with Winston
- **Dashboards**: Real-time environment overview

### External Monitoring (Optional)

Enable monitoring stack with:
```bash
docker-compose --profile monitoring up -d
```

This includes:
- **Prometheus**: Metrics collection
- **Grafana**: Dashboards and visualization
- **Pre-configured dashboards** for environment metrics

Access:
- Grafana: http://localhost:3000 (admin/admin123)
- Prometheus: http://localhost:9090

## 🔄 Auto-Destruction

Environments can be automatically destroyed to save costs:

### Configuration

```javascript
{
  "autoDestroy": {
    "enabled": true,
    "after": 24  // hours
  }
}
```

### Implementation

- **Cron Jobs**: Background jobs check for expired environments
- **Webhooks**: PR closure triggers immediate cleanup
- **Manual Override**: Users can disable auto-destruction
- **Grace Period**: Warning notifications before destruction

## 🎯 Use Cases

### Development Teams

- **Feature Testing**: Spin up environments for feature branches
- **Integration Testing**: Test complex integrations in isolated environments
- **Demo Environments**: Create demo instances for stakeholders
- **Performance Testing**: Load test in dedicated environments

### DevOps Teams

- **Infrastructure Testing**: Test Terraform changes safely
- **Deployment Validation**: Validate deployment procedures
- **Disaster Recovery**: Test backup and recovery procedures
- **Cost Optimization**: Automatic cleanup prevents resource waste

### QA Teams

- **Test Environment Management**: On-demand test environments
- **Parallel Testing**: Multiple environments for parallel test execution
- **Environment Snapshots**: Capture and restore environment states
- **Bug Reproduction**: Recreate specific environment conditions

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Development Setup

```bash
# Install dependencies
npm run install-all

# Set up pre-commit hooks
npm run prepare

# Run in development mode
npm run dev
```

## 📝 API Documentation

### Authentication Endpoints

- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration

### Environment Endpoints

- `GET /api/environments` - List environments
- `POST /api/environments` - Create environment
- `GET /api/environments/:id` - Get environment details
- `PUT /api/environments/:id` - Update environment
- `DELETE /api/environments/:id` - Destroy environment
- `POST /api/environments/:id/start` - Start environment
- `POST /api/environments/:id/stop` - Stop environment
- `GET /api/environments/:id/status` - Get environment status
- `GET /api/environments/:id/logs` - Get environment logs
- `POST /api/environments/:id/deploy` - Deploy to environment

### Webhook Endpoints

- `POST /api/webhooks/github` - GitHub webhook handler
- `POST /api/webhooks/jenkins` - Jenkins webhook handler

For detailed API documentation, visit `/api-docs` when the server is running.

## 🐛 Troubleshooting

### Common Issues

1. **Terraform Errors**:
   - Check AWS credentials and permissions
   - Verify Terraform version compatibility
   - Review resource limits and quotas

2. **Docker Issues**:
   - Ensure Docker daemon is running
   - Check for port conflicts
   - Verify Docker permissions

3. **Database Connection**:
   - Verify MongoDB is running
   - Check connection string format
   - Review network connectivity

4. **Authentication Problems**:
   - Verify JWT secret configuration
   - Check token expiration
   - Review user permissions

### Logs

Application logs are available in:
- Console output (development)
- `logs/` directory (production)
- Docker logs: `docker-compose logs app`

### Support

- Create an issue on GitHub
- Check existing documentation
- Review error logs and stack traces

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Terraform](https://terraform.io) for Infrastructure as Code
- [React](https://reactjs.org) for the frontend framework
- [Express.js](https://expressjs.com) for the backend API
- [MongoDB](https://mongodb.com) for data storage
- [Docker](https://docker.com) for containerization
- [GitHub Actions](https://github.com/features/actions) for CI/CD
- [Jenkins](https://jenkins.io) for build automation

---

**Built with ❤️ for DevOps teams who need reliable test environments on demand.**