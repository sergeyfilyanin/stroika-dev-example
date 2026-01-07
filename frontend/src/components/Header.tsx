import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Home, Key, FileText, LogOut } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';

interface HeaderProps {
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onOpenLogs: () => void;
}

const Header: React.FC<HeaderProps> = ({ apiKey, onSaveApiKey, onOpenLogs }) => {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const [showApiModal, setShowApiModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(apiKey);

  const handleSaveApiKey = () => {
    onSaveApiKey(tempApiKey);
    setShowApiModal(false);
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2 text-xl font-bold text-gray-900">
            <Home className="w-6 h-6 text-primary-600" />
            <span>{t.appName}</span>
          </Link>

          <div className="flex items-center space-x-4">
            <LanguageSwitcher />
            <button
              onClick={onOpenLogs}
              className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
              title={t.viewLogs}
            >
              <FileText className="w-4 h-4" />
              <span>{t.logs}</span>
            </button>
            <button
              onClick={() => setShowApiModal(true)}
              className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              <Key className="w-4 h-4" />
              <span>{apiKey ? t.apiConfigured : t.configureAPI}</span>
            </button>
            <button
              onClick={logout}
              className="flex items-center space-x-2 px-3 py-2 text-sm text-red-600 hover:text-red-800 transition-colors"
              title="Выйти"
            >
              <LogOut className="w-4 h-4" />
              <span>Выйти</span>
            </button>
          </div>
        </div>
      </div>

      {/* Модальное окно для настройки API */}
      {showApiModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">{t.apiConfiguration}</h3>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.apiKey}
              </label>
              <input
                type="password"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="sk-..."
                className="input-field"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t.getKeyAt} <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">platform.openai.com</a>
              </p>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={handleSaveApiKey}
                className="btn-primary flex-1"
              >
                {t.save}
              </button>
              <button
                onClick={() => setShowApiModal(false)}
                className="btn-secondary flex-1"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header; 