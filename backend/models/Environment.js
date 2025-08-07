const mongoose = require('mongoose');

const environmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['creating', 'active', 'destroying', 'failed', 'stopped'],
    default: 'creating'
  },
  type: {
    type: String,
    enum: ['development', 'staging', 'testing', 'demo'],
    required: true
  },
  branch: {
    type: String,
    required: true
  },
  repository: {
    type: String,
    required: true
  },
  infrastructure: {
    provider: {
      type: String,
      enum: ['aws', 'azure', 'gcp', 'docker'],
      required: true
    },
    region: String,
    resources: {
      cpu: String,
      memory: String,
      storage: String
    }
  },
  endpoints: [{
    name: String,
    url: String,
    type: {
      type: String,
      enum: ['web', 'api', 'database', 'other']
    }
  }],
  creator: {
    type: String,
    required: true
  },
  team: String,
  tags: [String],
  autoDestroy: {
    enabled: {
      type: Boolean,
      default: true
    },
    after: {
      type: Number,
      default: 24 // hours
    }
  },
  terraformState: {
    workspace: String,
    stateFile: String,
    lastApplied: Date
  },
  deploymentInfo: {
    githubRunId: String,
    jenkinsJobId: String,
    commitSha: String,
    deployedAt: Date
  },
  metrics: {
    cost: Number,
    uptime: Number,
    lastAccessed: Date
  }
}, {
  timestamps: true
});

// Index for efficient queries
environmentSchema.index({ status: 1, creator: 1 });
environmentSchema.index({ branch: 1, repository: 1 });
environmentSchema.index({ 'autoDestroy.enabled': 1, createdAt: 1 });

// Virtual for environment age
environmentSchema.virtual('age').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60)); // age in hours
});

// Method to check if environment should be auto-destroyed
environmentSchema.methods.shouldAutoDestroy = function() {
  if (!this.autoDestroy.enabled) return false;
  return this.age >= this.autoDestroy.after;
};

module.exports = mongoose.model('Environment', environmentSchema);