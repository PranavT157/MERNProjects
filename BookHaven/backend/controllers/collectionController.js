const Collection = require('../models/Collection');
const Book = require('../models/Book');
const { ErrorResponse } = require('../middleware/errorHandler');

// @desc    Get user's collections
// @route   GET /api/collections?page=1&limit=10
// @access  Private
const getMyCollections = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, category } = req.query;

    let query = { owner: req.user.id };
    
    if (category && category !== 'all') {
      query.category = category;
    }

    const skip = (page - 1) * limit;

    const collections = await Collection.find(query)
      .populate('books.book', 'title authors imageLinks averageRating')
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Collection.countDocuments(query);

    const collectionsWithCount = collections.map(collection => ({
      ...collection.toObject(),
      bookCount: collection.books.length
    }));

    res.status(200).json({
      success: true,
      data: {
        collections: collectionsWithCount,
        pagination: {
          current: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single collection
// @route   GET /api/collections/:id
// @access  Private/Public (depending on collection privacy)
const getCollection = async (req, res, next) => {
  try {
    const collection = await Collection.findById(req.params.id)
      .populate('owner', 'name avatar')
      .populate('books.book', 'title authors imageLinks averageRating description publishedDate')
      .populate('collaborators.user', 'name avatar');

    if (!collection) {
      return next(new ErrorResponse('Collection not found', 404));
    }

    // Check if user can access this collection
    const isOwner = req.user && collection.owner._id.toString() === req.user.id.toString();
    const isCollaborator = req.user && collection.collaborators.some(collab => 
      collab.user._id.toString() === req.user.id.toString()
    );

    if (!collection.isPublic && !isOwner && !isCollaborator) {
      return next(new ErrorResponse('Not authorized to view this collection', 403));
    }

    const collectionData = {
      ...collection.toObject(),
      bookCount: collection.books.length,
      canEdit: isOwner || (isCollaborator && collection.collaborators.find(collab => 
        collab.user._id.toString() === req.user.id.toString()
      )?.permission === 'edit')
    };

    res.status(200).json({
      success: true,
      data: { collection: collectionData }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new collection
// @route   POST /api/collections
// @access  Private
const createCollection = async (req, res, next) => {
  try {
    const { name, description, isPublic = false, category = 'general', tags } = req.body;

    // Check if user already has a collection with this name
    const existingCollection = await Collection.findOne({
      owner: req.user.id,
      name: { $regex: new RegExp(`^${name}$`, 'i') }
    });

    if (existingCollection) {
      return next(new ErrorResponse('You already have a collection with this name', 400));
    }

    const collection = await Collection.create({
      name,
      description,
      isPublic,
      category,
      tags: tags || [],
      owner: req.user.id
    });

    const populatedCollection = await Collection.findById(collection._id)
      .populate('owner', 'name avatar');

    res.status(201).json({
      success: true,
      message: 'Collection created successfully',
      data: { 
        collection: {
          ...populatedCollection.toObject(),
          bookCount: 0
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update collection
// @route   PUT /api/collections/:id
// @access  Private
const updateCollection = async (req, res, next) => {
  try {
    const collection = await Collection.findById(req.params.id);

    if (!collection) {
      return next(new ErrorResponse('Collection not found', 404));
    }

    // Check if user owns this collection or has edit permission
    const isOwner = collection.owner.toString() === req.user.id.toString();
    const canEdit = collection.collaborators.some(collab => 
      collab.user.toString() === req.user.id.toString() && 
      collab.permission === 'edit'
    );

    if (!isOwner && !canEdit) {
      return next(new ErrorResponse('Not authorized to update this collection', 403));
    }

    const { name, description, isPublic, category, tags, sortOrder } = req.body;

    const updatedCollection = await Collection.findByIdAndUpdate(
      req.params.id,
      {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(isPublic !== undefined && { isPublic }),
        ...(category && { category }),
        ...(tags && { tags }),
        ...(sortOrder && { sortOrder })
      },
      { new: true, runValidators: true }
    ).populate('owner', 'name avatar')
     .populate('books.book', 'title authors imageLinks');

    res.status(200).json({
      success: true,
      message: 'Collection updated successfully',
      data: { collection: updatedCollection }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete collection
// @route   DELETE /api/collections/:id
// @access  Private
const deleteCollection = async (req, res, next) => {
  try {
    const collection = await Collection.findById(req.params.id);

    if (!collection) {
      return next(new ErrorResponse('Collection not found', 404));
    }

    // Only owner can delete collection
    if (collection.owner.toString() !== req.user.id.toString()) {
      return next(new ErrorResponse('Not authorized to delete this collection', 403));
    }

    await Collection.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Collection deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add book to collection
// @route   POST /api/collections/:id/books
// @access  Private
const addBookToCollection = async (req, res, next) => {
  try {
    const { bookId, status = 'want-to-read', rating, review, notes } = req.body;

    const collection = await Collection.findById(req.params.id);

    if (!collection) {
      return next(new ErrorResponse('Collection not found', 404));
    }

    // Check permissions
    const isOwner = collection.owner.toString() === req.user.id.toString();
    const canEdit = collection.collaborators.some(collab => 
      collab.user.toString() === req.user.id.toString() && 
      ['edit', 'admin'].includes(collab.permission)
    );

    if (!isOwner && !canEdit) {
      return next(new ErrorResponse('Not authorized to add books to this collection', 403));
    }

    // Check if book exists (create if from Google Books API)
    let book = await Book.findById(bookId);
    if (!book) {
      return next(new ErrorResponse('Book not found. Please add the book first.', 404));
    }

    // Check if book is already in collection
    const existingBook = collection.books.find(item => 
      item.book.toString() === bookId.toString()
    );

    if (existingBook) {
      return next(new ErrorResponse('Book is already in this collection', 400));
    }

    // Add book to collection
    const bookData = {
      book: bookId,
      status,
      addedAt: new Date()
    };

    if (rating) bookData.rating = rating;
    if (review) bookData.review = review;
    if (notes) bookData.notes = notes;
    if (status === 'currently-reading') bookData.startedReading = new Date();
    if (status === 'read') {
      bookData.finishedReading = new Date();
      bookData.startedReading = bookData.startedReading || new Date();
    }

    collection.books.push(bookData);
    await collection.save();

    const updatedCollection = await Collection.findById(req.params.id)
      .populate('books.book', 'title authors imageLinks averageRating');

    res.status(200).json({
      success: true,
      message: 'Book added to collection successfully',
      data: { collection: updatedCollection }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove book from collection
// @route   DELETE /api/collections/:id/books/:bookId
// @access  Private
const removeBookFromCollection = async (req, res, next) => {
  try {
    const { id: collectionId, bookId } = req.params;

    const collection = await Collection.findById(collectionId);

    if (!collection) {
      return next(new ErrorResponse('Collection not found', 404));
    }

    // Check permissions
    const isOwner = collection.owner.toString() === req.user.id.toString();
    const canEdit = collection.collaborators.some(collab => 
      collab.user.toString() === req.user.id.toString() && 
      ['edit', 'admin'].includes(collab.permission)
    );

    if (!isOwner && !canEdit) {
      return next(new ErrorResponse('Not authorized to remove books from this collection', 403));
    }

    // Find and remove book
    const bookIndex = collection.books.findIndex(item => 
      item.book.toString() === bookId.toString()
    );

    if (bookIndex === -1) {
      return next(new ErrorResponse('Book not found in this collection', 404));
    }

    collection.books.splice(bookIndex, 1);
    await collection.save();

    res.status(200).json({
      success: true,
      message: 'Book removed from collection successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update book status in collection
// @route   PUT /api/collections/:id/books/:bookId
// @access  Private
const updateBookInCollection = async (req, res, next) => {
  try {
    const { id: collectionId, bookId } = req.params;
    const { status, rating, review, notes, currentPage, totalPages } = req.body;

    const collection = await Collection.findById(collectionId);

    if (!collection) {
      return next(new ErrorResponse('Collection not found', 404));
    }

    // Check permissions
    const isOwner = collection.owner.toString() === req.user.id.toString();
    const canEdit = collection.collaborators.some(collab => 
      collab.user.toString() === req.user.id.toString() && 
      ['edit', 'admin'].includes(collab.permission)
    );

    if (!isOwner && !canEdit) {
      return next(new ErrorResponse('Not authorized to update books in this collection', 403));
    }

    // Find book in collection
    const bookIndex = collection.books.findIndex(item => 
      item.book.toString() === bookId.toString()
    );

    if (bookIndex === -1) {
      return next(new ErrorResponse('Book not found in this collection', 404));
    }

    const bookItem = collection.books[bookIndex];

    // Update book data
    if (status) {
      bookItem.status = status;
      if (status === 'currently-reading' && !bookItem.startedReading) {
        bookItem.startedReading = new Date();
      }
      if (status === 'read' && !bookItem.finishedReading) {
        bookItem.finishedReading = new Date();
      }
    }

    if (rating) bookItem.rating = rating;
    if (review !== undefined) bookItem.review = review;
    if (notes !== undefined) bookItem.notes = notes;

    // Update reading progress
    if (currentPage !== undefined) {
      if (!bookItem.progress) bookItem.progress = {};
      bookItem.progress.currentPage = currentPage;
      
      if (totalPages) {
        bookItem.progress.totalPages = totalPages;
        bookItem.progress.percentage = Math.round((currentPage / totalPages) * 100);
      }
    }

    await collection.save();

    const updatedCollection = await Collection.findById(collectionId)
      .populate('books.book', 'title authors imageLinks averageRating');

    res.status(200).json({
      success: true,
      message: 'Book updated in collection successfully',
      data: { collection: updatedCollection }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public collections
// @route   GET /api/collections/public
// @access  Public
const getPublicCollections = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, category } = req.query;

    let query = { isPublic: true };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    if (category && category !== 'all') {
      query.category = category;
    }

    const skip = (page - 1) * limit;

    const collections = await Collection.find(query)
      .populate('owner', 'name avatar')
      .populate('books.book', 'title authors imageLinks')
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Collection.countDocuments(query);

    const collectionsWithCount = collections.map(collection => ({
      ...collection.toObject(),
      bookCount: collection.books.length
    }));

    res.status(200).json({
      success: true,
      data: {
        collections: collectionsWithCount,
        pagination: {
          current: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyCollections,
  getCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookToCollection,
  removeBookFromCollection,
  updateBookInCollection,
  getPublicCollections
};