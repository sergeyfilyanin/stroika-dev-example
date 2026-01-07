import React from 'react';
import { SearchResult, PriceSearchResult } from '../services/webSearchService';
import { ExternalLink, ShoppingCart, MapPin } from 'lucide-react';

interface WebSearchResultsProps {
  results: SearchResult[] | PriceSearchResult[];
  isLoading?: boolean;
  title?: string;
  showPrices?: boolean;
}

export const WebSearchResults: React.FC<WebSearchResultsProps> = ({
  results,
  isLoading = false,
  title = 'Результаты поиска',
  showPrices = false
}) => {
  if (isLoading) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
        <div className="flex items-center space-x-2">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          <span className="text-blue-800">Поиск актуальных цен...</span>
        </div>
      </div>
    );
  }

  if (!results || results.length === 0) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
        <div className="flex items-center space-x-2">
          <ShoppingCart className="h-4 w-4 text-yellow-600" />
          <span className="text-yellow-800">Информация о ценах не найдена</span>
        </div>
        <p className="text-sm text-yellow-700 mt-1">
          Рекомендуется проверить цены в местных строительных магазинах
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-2 bg-gradient-to-br from-green-500 to-green-600 rounded-lg">
          <ShoppingCart className="h-5 w-5 text-white" />
        </div>
        <h3 className="text-xl font-bold text-gray-900">{title}</h3>
      </div>
      
      <div className="space-y-4">
        {results.map((result, index) => (
          <div key={index} className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-4 border border-gray-200 hover:shadow-md transition-all">
            {showPrices && 'price' in result ? (
              // Отображение результатов с ценами
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-gray-900 text-lg">
                    {(result as PriceSearchResult).material}
                  </h4>
                  <span className="text-xl font-bold text-green-600 bg-green-100 px-3 py-1 rounded-lg">
                    {(result as PriceSearchResult).price}
                  </span>
                </div>
                
                <div className="flex items-center space-x-2 mb-3">
                  <MapPin className="h-4 w-4 text-blue-500" />
                  <span className="text-sm font-medium text-gray-700">
                    {(result as PriceSearchResult).store}
                  </span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                    {(result as PriceSearchResult).source}
                  </span>
                  <a
                    href={(result as PriceSearchResult).url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 text-sm text-white bg-blue-600 hover:bg-blue-700 px-3 py-2 rounded-lg transition-colors"
                  >
                    <span>Перейти</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : (
              // Отображение обычных результатов поиска
              <div>
                <h4 className="font-medium text-gray-900 mb-1">
                  {(result as SearchResult).title}
                </h4>
                
                <p className="text-sm text-gray-600 mb-2">
                  {(result as SearchResult).snippet}
                </p>
                
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">
                    Источник: {(result as SearchResult).source}
                  </span>
                  <a
                    href={(result as SearchResult).url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-800"
                  >
                    <span>Открыть</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      
      <div className="mt-6 p-3 bg-blue-50 rounded-lg border border-blue-200">
        <p className="text-sm text-blue-700 font-medium">
          💡 Цены обновляются автоматически. Рекомендуем проверить актуальные цены в магазинах.
        </p>
      </div>
    </div>
  );
}; 