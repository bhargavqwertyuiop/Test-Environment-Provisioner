const Joi = require('joi');

const environmentSchema = Joi.object({
  name: Joi.string().alphanum().min(3).max(30).required(),
  description: Joi.string().max(500),
  type: Joi.string().valid('development', 'staging', 'testing', 'demo').required(),
  branch: Joi.string().required(),
  repository: Joi.string().required(),
  infrastructure: Joi.object({
    provider: Joi.string().valid('aws', 'azure', 'gcp', 'docker').required(),
    region: Joi.string(),
    resources: Joi.object({
      cpu: Joi.string(),
      memory: Joi.string(),
      storage: Joi.string()
    }),
    image: Joi.string(),
    appPort: Joi.number().integer().min(1000).max(65535),
    dbPort: Joi.number().integer().min(1000).max(65535),
    includeDatabase: Joi.boolean()
  }).required(),
  team: Joi.string(),
  tags: Joi.array().items(Joi.string()),
  autoDestroy: Joi.object({
    enabled: Joi.boolean(),
    after: Joi.number().integer().min(1).max(168) // 1 hour to 1 week
  })
});

const validateEnvironment = (req, res, next) => {
  const { error } = environmentSchema.validate(req.body);
  
  if (error) {
    return res.status(400).json({ 
      message: 'Validation error', 
      details: error.details.map(detail => detail.message)
    });
  }
  
  next();
};

module.exports = {
  validateEnvironment
};