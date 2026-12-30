import express from 'express';
import {
  getCustomers,
  createClaim,
  getSimilarClaims,
  findClaim,
  submitClaim,
  getUnhandledClaims,
  updateClaim
} from '../controllers/claimController.js';

const router = express.Router();

router.route('/customers').get(getCustomers);
router.route('/createClaim').post(createClaim);
router.route('/similarClaims').post(getSimilarClaims);
router.route('/findClaim').post(findClaim);
router.route('/submitClaim').post(submitClaim);
router.route('/unhandledClaims').get(getUnhandledClaims);
router.route('/updateClaim').post(updateClaim);

export default router;
