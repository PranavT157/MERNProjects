const express = require('express');
const {
  searchBooks,
  getBook,
  addBook,
  rateBook,
  getTrendingBooks
} = require('../controllers/bookController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/search', searchBooks);
router.get('/trending', getTrendingBooks);
router.get('/:id', optionalAuth, getBook);

// Protected routes
router.post('/', protect, addBook);
router.post('/:id/rate', protect, rateBook);

module.exports = router;