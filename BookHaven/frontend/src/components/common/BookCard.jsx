import React from 'react';
import { Star } from 'lucide-react';
import { useApp } from '../../hooks/useApp';

const BookCard = ({ book, onAddToCollection }) => {
  const { currentUser } = useApp();
  
  return (
    <div className="bg-white rounded-lg shadow-md p-4 hover:shadow-lg transition-shadow">
      <div className="flex space-x-4">
        <img
          src={book.imageLinks?.thumbnail || `https://via.placeholder.com/80x120.png/009688/fff?text=${book.title.charAt(0)}`}
          alt={book.title}
          className="w-20 h-28 object-cover rounded"
        />
        <div className="flex-1">
          <h3 className="font-semibold text-lg text-gray-900 mb-1">{book.title}</h3>
          <p className="text-sm text-gray-600 mb-2">by {book.authors?.join(', ')}</p>
          <div className="flex items-center mb-2">
            <Star className="h-4 w-4 text-yellow-400 fill-current" />
            <span className="ml-1 text-sm text-gray-600">{book.averageRating || 'N/A'}</span>
          </div>
          <p className="text-sm text-gray-700 line-clamp-2">{book.description}</p>
          <div className="mt-3 flex space-x-2">
            {currentUser && (
              <button
                onClick={() => onAddToCollection(book)}
                className="bg-indigo-600 text-white px-3 py-1 rounded text-sm hover:bg-indigo-700"
              >
                Add to Collection
              </button>
            )}
            <button className="border border-gray-300 text-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-50">
              View Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookCard;