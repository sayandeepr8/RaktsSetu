const express = require('express');
const { body } = require('express-validator');
const {
  createRequest,
  getMyRequests,
  updateRequestStatus,
  getNearbyOpenRequests,
} = require('../controllers/donationRequestController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/nearby', getNearbyOpenRequests);
router.get('/mine', protect, getMyRequests);

router.post(
  '/',
  protect,
  [
    body('patientName').trim().notEmpty(),
    body('bloodGroup').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    body('unitsNeeded').isInt({ min: 1 }),
    body('contactNumber').trim().notEmpty(),
  ],
  validate,
  createRequest
);

router.put('/:id/status', protect, updateRequestStatus);

module.exports = router;
