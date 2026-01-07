import React, { useState } from 'react';
import { WebSearchService, PriceSearchResult } from '../services/webSearchService';
import { WebSearchResults } from './WebSearchResults';
import { Search } from 'lucide-react';

interface PriceSearchProps {
  onPriceFound?: (prices: PriceSearchResult[]) => void;
}

export const PriceSearch: React.FC<PriceSearchProps> = ({ onPriceFound }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [location, setLocation] = useState('Deutschland');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<PriceSearchResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      setError('Введите название материала или товара');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResults([]);

    try {
      // Сначала пробуем поиск цен
      const prices = await WebSearchService.searchPrices(searchTerm, location);
      
      if (prices.length > 0) {
        setResults(prices);
        if (onPriceFound) {
          onPriceFound(prices);
        }
      } else {
        // Если цены не найдены, пробуем поиск сложного товара
        const complexResults = await WebSearchService.searchComplexProduct(searchTerm, location);
        
        if (complexResults.length > 0) {
          // Конвертируем результаты в формат цен
          const convertedResults = complexResults.map(result => ({
            material: searchTerm,
            price: 'Цена по запросу',
            store: extractStoreFromUrl(result.url),
            url: result.url,
            source: result.source
          }));
          
          setResults(convertedResults);
          if (onPriceFound) {
            onPriceFound(convertedResults);
          }
        } else {
          // Этот блок теперь никогда не должен выполняться, так как мы всегда возвращаем результаты
          setError(`Произошла неожиданная ошибка. Попробуйте еще раз.`);
        }
      }
    } catch (err) {
      setError('Ошибка при поиске цен. Попробуйте позже.');
      console.error('Price search error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const extractStoreFromUrl = (url: string): string => {
    const lowerUrl = url.toLowerCase();
    if (lowerUrl.includes('obi.de')) return 'OBI';
    if (lowerUrl.includes('bauhaus.info')) return 'Bauhaus';
    if (lowerUrl.includes('hornbach.de')) return 'Hornbach';
    if (lowerUrl.includes('toom.de')) return 'Toom';
    return 'Магазин';
  };



  return (
    <div className="bg-white rounded-2xl shadow-lg p-8">
      <div className="flex items-center space-x-3 mb-8">
        <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl">
          <Search className="h-6 w-6 text-white" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Поиск цен</h2>
          <p className="text-gray-600">Найдите актуальные цены на любые товары</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Поисковая строка */}
        <div className="flex space-x-3">
          <div className="flex-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Введите название товара..."
              className="w-full px-6 py-4 text-lg border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={isLoading}
            className="px-8 py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white text-lg font-medium rounded-xl hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
          >
            {isLoading ? 'Поиск...' : 'Найти'}
          </button>
        </div>



        {/* Ошибка */}
        {error && (
          <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4">
            <p className="text-red-800 font-medium">{error}</p>
          </div>
        )}

        {/* Результаты */}
        {results.length > 0 && (
          <div className="mt-8">
            <WebSearchResults
              results={results}
              title={`Результаты поиска для "${searchTerm}"`}
              showPrices={true}
            />
          </div>
        )}
      </div>


    </div>
  );
}; 