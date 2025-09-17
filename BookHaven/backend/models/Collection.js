const mongoose = require('mongoose');

const collectionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Collection name is required'],
    trim: true,
    maxlength: [100, 'Collection name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  books: [{
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true
    },
    addedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['want-to-read', 'currently-reading', 'read', 'did-not-finish'],
      default: 'want-to-read'
    },
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    review: {
      type: String,
      maxlength: [1000, 'Review cannot exceed 1000 characters']
    },
    notes: {
      type: String,
      maxlength: [2000, 'Notes cannot exceed 2000 characters']
    },
    progress: {
      currentPage: {
        type: Number,
        default: 0
      },
      totalPages: Number,
      percentage: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
      }
    },
    startedReading: Date,
    finishedReading: Date
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  collaborators: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    permission: {
      type: String,
      enum: ['view', 'edit', 'admin'],
      default: 'view'
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  tags: [{
    type: String,
    trim: true
  }],
  category: {
    type: String,
    enum: [
      'general', 'favorites', 'want-to-read', 'currently-reading', 
      'completed', 'wishlist', 'recommendations', 'book-club', 'custom'
    ],
    default: 'general'
  },
  sortOrder: {
    type: String,
    enum: ['date-added', 'title', 'author', 'rating', 'custom'],
    default: 'date-added'
  }
}, {
  timestamps: true
});

// Virtual for book count
collectionSchema.virtual('bookCount').get(function() {
  return this.books.length;
});

// Method to add book to collection
collectionSchema.methods.addBook = function(bookId, status = 'want-to-read') {
  const existingBook = this.books.find(item => 
    item.book.toString() === bookId.toString()
  );
  
  if (!existingBook) {
    this.books.push({ book: bookId, status });
    return this.save();
  }
  
  return Promise.resolve(this);
};

// Method to remove book from collection
collectionSchema.methods.removeBook = function(bookId) {
  this.books = this.books.filter(item => 
    item.book.toString() !== bookId.toString()
  );
  
  return this.save();
};

// Method to update book status
collectionSchema.methods.updateBookStatus = function(bookId, status, additionalData = {}) {
  const bookIndex = this.books.findIndex(item => 
    item.book.toString() === bookId.toString()
  );
  
  if (bookIndex > -1) {
    this.books[bookIndex].status = status;
    
    // Update additional fields if provided
    Object.keys(additionalData).forEach(key => {
      if (additionalData[key] !== undefined) {
        this.books[bookIndex][key] = additionalData[key];
      }
    });
    
    return this.save();
  }
  
  return Promise.resolve(this);
};

module.exports = mongoose.model('Collection', collectionSchema);