const express = require('express');
const {
  getMyCollections,
  getCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookToCollection,
  removeBookFromCollection,
  updateBookInCollection,
  getPublicCollections
} = require('../controllers/collectionController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/public', getPublicCollections);

// Protected routes
router.get('/', protect, getMyCollections);
router.post('/', protect, createCollection);
router.get('/:id', optionalAuth, getCollection);
router.put('/:id', protect, updateCollection);
router.delete('/:id', protect, deleteCollection);

// Book management in collections
router.post('/:id/books', protect, addBookToCollection);
router.delete('/:id/books/:bookId', protect, removeBookFromCollection);
router.put('/:id/books/:bookId', protect, updateBookInCollection);

module.exports = router;