import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShoppingCart } from 'lucide-react';
import { PriceSearch } from './PriceSearch';
import { useLanguage } from '../contexts/LanguageContext';

const PriceSearchPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { t } = useLanguage();

  return (
    <div className="max-w-4xl mx-auto">
      {/* Заголовок */}
      <div className="mb-8">
        <Link 
          to="/" 
          className="inline-flex items-center space-x-2 text-blue-600 hover:text-blue-800 mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Вернуться к проектам</span>
        </Link>
        
        <div className="flex items-center space-x-3">
          <div className="p-3 bg-blue-100 rounded-lg">
            <ShoppingCart className="h-8 w-8 text-blue-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Универсальный поиск цен</h1>
            <p className="text-gray-600 mt-1">
              Найдите актуальные цены на любые товары в немецких магазинах
            </p>
          </div>
        </div>
      </div>

      {/* Основной контент */}
      <div className="max-w-4xl mx-auto">
        <PriceSearch />
      </div>
    </div>
  );
};

export default PriceSearchPage; 