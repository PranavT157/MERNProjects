const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  googleBooksId: {
    type: String,
    unique: true,
    sparse: true
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true
  },
  authors: [{
    type: String,
    trim: true
  }],
  description: {
    type: String,
    trim: true
  },
  publishedDate: {
    type: String
  },
  pageCount: {
    type: Number
  },
  categories: [{
    type: String,
    trim: true
  }],
  averageRating: {
    type: Number,
    min: 0,
    max: 5
  },
  ratingsCount: {
    type: Number,
    default: 0
  },
  imageLinks: {
    thumbnail: String,
    small: String,
    medium: String,
    large: String
  },
  language: {
    type: String,
    default: 'en'
  },
  isbn: {
    isbn10: String,
    isbn13: String
  },
  publisher: {
    type: String,
    trim: true
  },
  // Custom ratings and reviews from our users
  userRatings: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    review: {
      type: String,
      maxlength: [1000, 'Review cannot exceed 1000 characters']
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Calculate average user rating
bookSchema.methods.calculateAverageRating = function() {
  if (this.userRatings.length === 0) return this.averageRating || 0;
  
  const sum = this.userRatings.reduce((acc, rating) => acc + rating.rating, 0);
  return (sum / this.userRatings.length).toFixed(1);
};

module.exports = mongoose.model('Book', bookSchema);