const Book = require('../models/Book');
const axios = require('axios');
const { ErrorResponse } = require('../middleware/errorHandler');

// @desc    Search books using Google Books API
// @route   GET /api/books/search?q=query&page=1&limit=10
// @access  Public
const searchBooks = async (req, res, next) => {
  try {
    const { q: query, page = 1, limit = 10 } = req.query;

    if (!query) {
      return next(new ErrorResponse('Search query is required', 400));
    }

    const startIndex = (page - 1) * limit;
    
    const response = await axios.get('https://www.googleapis.com/books/v1/volumes', {
      params: {
        q: query,
        startIndex,
        maxResults: limit,
        key: process.env.GOOGLE_BOOKS_API_KEY
      }
    });

    const books = response.data.items || [];
    const totalItems = response.data.totalItems || 0;

    // Transform Google Books data to our format
    const transformedBooks = books.map(item => ({
      googleBooksId: item.id,
      title: item.volumeInfo.title,
      authors: item.volumeInfo.authors || [],
      description: item.volumeInfo.description,
      publishedDate: item.volumeInfo.publishedDate,
      pageCount: item.volumeInfo.pageCount,
      categories: item.volumeInfo.categories || [],
      averageRating: item.volumeInfo.averageRating,
      ratingsCount: item.volumeInfo.ratingsCount,
      imageLinks: item.volumeInfo.imageLinks || {},
      language: item.volumeInfo.language,
      publisher: item.volumeInfo.publisher,
      isbn: {
        isbn10: item.volumeInfo.industryIdentifiers?.find(id => id.type === 'ISBN_10')?.identifier,
        isbn13: item.volumeInfo.industryIdentifiers?.find(id => id.type === 'ISBN_13')?.identifier
      }
    }));

    res.status(200).json({
      success: true,
      data: {
        books: transformedBooks,
        pagination: {
          current: parseInt(page),
          limit: parseInt(limit),
          total: totalItems,
          pages: Math.ceil(totalItems / limit)
        }
      }
    });
  } catch (error) {
    console.error('Google Books API Error:', error.response?.data || error.message);
    next(new ErrorResponse('Error searching books', 500));
  }
};

// @desc    Get book by Google Books ID or our database ID
// @route   GET /api/books/:id
// @access  Public
const getBook = async (req, res, next) => {
  try {
    const { id } = req.params;

    // First try to find in our database
    let book = await Book.findOne({
      $or: [
        { _id: id },
        { googleBooksId: id }
      ]
    }).populate('userRatings.user', 'name avatar');

    // If not found in database, try Google Books API
    if (!book) {
      try {
        const response = await axios.get(`https://www.googleapis.com/books/v1/volumes/${id}`);
        const item = response.data;

        book = {
          googleBooksId: item.id,
          title: item.volumeInfo.title,
          authors: item.volumeInfo.authors || [],
          description: item.volumeInfo.description,
          publishedDate: item.volumeInfo.publishedDate,
          pageCount: item.volumeInfo.pageCount,
          categories: item.volumeInfo.categories || [],
          averageRating: item.volumeInfo.averageRating,
          ratingsCount: item.volumeInfo.ratingsCount,
          imageLinks: item.volumeInfo.imageLinks || {},
          language: item.volumeInfo.language,
          publisher: item.volumeInfo.publisher,
          isbn: {
            isbn10: item.volumeInfo.industryIdentifiers?.find(id => id.type === 'ISBN_10')?.identifier,
            isbn13: item.volumeInfo.industryIdentifiers?.find(id => id.type === 'ISBN_13')?.identifier
          },
          userRatings: []
        };
      } catch (apiError) {
        return next(new ErrorResponse('Book not found', 404));
      }
    }

    res.status(200).json({
      success: true,
      data: { book }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add book to our database
// @route   POST /api/books
// @access  Private
const addBook = async (req, res, next) => {
  try {
    const bookData = { ...req.body, addedBy: req.user.id };

    // Check if book with this Google Books ID already exists
    if (bookData.googleBooksId) {
      const existingBook = await Book.findOne({ googleBooksId: bookData.googleBooksId });
      if (existingBook) {
        return res.status(200).json({
          success: true,
          message: 'Book already exists in database',
          data: { book: existingBook }
        });
      }
    }

    const book = await Book.create(bookData);

    res.status(201).json({
      success: true,
      message: 'Book added successfully',
      data: { book }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add rating/review to book
// @route   POST /api/books/:id/rate
// @access  Private
const rateBook = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rating, review } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return next(new ErrorResponse('Rating must be between 1 and 5', 400));
    }

    let book = await Book.findOne({
      $or: [
        { _id: id },
        { googleBooksId: id }
      ]
    });

    // If book doesn't exist in our database, we need to create it first
    if (!book) {
      return next(new ErrorResponse('Book must be added to database before rating', 404));
    }

    // Check if user already rated this book
    const existingRatingIndex = book.userRatings.findIndex(
      r => r.user.toString() === req.user.id.toString()
    );

    if (existingRatingIndex > -1) {
      // Update existing rating
      book.userRatings[existingRatingIndex].rating = rating;
      book.userRatings[existingRatingIndex].review = review;
    } else {
      // Add new rating
      book.userRatings.push({
        user: req.user.id,
        rating,
        review
      });
    }

    await book.save();

    // Populate user data for response
    await book.populate('userRatings.user', 'name avatar');

    res.status(200).json({
      success: true,
      message: 'Rating added successfully',
      data: { book }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get trending/popular books
// @route   GET /api/books/trending
// @access  Public
const getTrendingBooks = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;

    // Get books with highest average ratings and most ratings
    const books = await Book.aggregate([
      {
        $addFields: {
          userRatingCount: { $size: '$userRatings' },
          avgUserRating: { $avg: '$userRatings.rating' }
        }
      },
      {
        $match: {
          userRatingCount: { $gte: 1 } // At least 1 user rating
        }
      },
      {
        $sort: {
          avgUserRating: -1,
          userRatingCount: -1,
          createdAt: -1
        }
      },
      {
        $limit: parseInt(limit)
      }
    ]);

    res.status(200).json({
      success: true,
      data: { books }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  searchBooks,
  getBook,
  addBook,
  rateBook,
  getTrendingBooks
};