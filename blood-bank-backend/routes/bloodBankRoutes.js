const express = require('express');
const { body } = require('express-validator');
const {
  createBloodBank,
  getBloodBanks,
  getBloodBankById,
  updateBloodBank,
  updateInventory,
} = require('../controllers/bloodBankController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/', getBloodBanks);
router.get('/:id', getBloodBankById);

router.post(
  '/',
  protect,
  authorize('bloodbank_admin', 'super_admin'),
  [
    body('name').trim().notEmpty(),
    body('type').isIn(['government', 'private', 'ngo']),
    body('licenseNumber').trim().notEmpty(),
    body('contactNumber').trim().notEmpty(),
    body('longitude').isFloat({ min: -180, max: 180 }),
    body('latitude').isFloat({ min: -90, max: 90 }),
  ],
  validate,
  createBloodBank
);

router.put('/:id', protect, authorize('bloodbank_admin', 'super_admin'), updateBloodBank);

router.put(
  '/:id/inventory',
  protect,
  authorize('bloodbank_admin', 'super_admin'),
  [
    body('bloodGroup').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    body('unitsAvailable').isInt({ min: 0 }),
  ],
  validate,
  updateInventory
);

module.exports = router;
