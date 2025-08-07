const express = require('express');
const router = express.Router();
const environmentController = require('../controllers/environmentController');
const { validateEnvironment } = require('../middleware/validation');
const auth = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(auth);

// GET /api/environments - List all environments
router.get('/', environmentController.listEnvironments);

// GET /api/environments/:id - Get specific environment
router.get('/:id', environmentController.getEnvironment);

// POST /api/environments - Create new environment
router.post('/', validateEnvironment, environmentController.createEnvironment);

// PUT /api/environments/:id - Update environment
router.put('/:id', environmentController.updateEnvironment);

// DELETE /api/environments/:id - Destroy environment
router.delete('/:id', environmentController.destroyEnvironment);

// POST /api/environments/:id/start - Start stopped environment
router.post('/:id/start', environmentController.startEnvironment);

// POST /api/environments/:id/stop - Stop running environment
router.post('/:id/stop', environmentController.stopEnvironment);

// GET /api/environments/:id/status - Get environment status
router.get('/:id/status', environmentController.getEnvironmentStatus);

// GET /api/environments/:id/logs - Get environment logs
router.get('/:id/logs', environmentController.getEnvironmentLogs);

// POST /api/environments/:id/deploy - Deploy specific branch/commit
router.post('/:id/deploy', environmentController.deployEnvironment);

module.exports = router;