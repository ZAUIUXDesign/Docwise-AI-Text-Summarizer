const express = require('express');
const router = express.Router();
const summaryController = require('../controllers/summaryController');
const authenticate = require('../middleware/authMiddleware');

const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

router.use(authenticate);

// Get all summaries for user
router.get('/', summaryController.getAllSummaries);

// Save a new summary
router.post('/', summaryController.saveSummary);

// API for summarizing text or PDF
router.post('/summarize', upload.single('file'), summaryController.summarize);

// Delete a summary
router.delete('/:id', summaryController.deleteSummary);

module.exports = router;
