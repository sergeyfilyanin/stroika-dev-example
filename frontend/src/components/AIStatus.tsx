import React from 'react';
import { CheckCircle, AlertCircle, WifiOff } from 'lucide-react';

interface AIStatusProps {
  apiKey: string;
  isConnected?: boolean;
  lastError?: string;
}

const AIStatus: React.FC<AIStatusProps> = ({ apiKey, isConnected, lastError }) => {
  if (!apiKey) {
    return (
      <div className="flex items-center space-x-2 text-orange-600">
        <AlertCircle className="w-4 h-4" />
        <span className="text-sm">API ключ не настроен</span>
      </div>
    );
  }

  if (lastError) {
    return (
      <div className="flex items-center space-x-2 text-red-600">
        <AlertCircle className="w-4 h-4" />
        <span className="text-sm">Ошибка подключения</span>
      </div>
    );
  }

  if (isConnected === false) {
    return (
      <div className="flex items-center space-x-2 text-gray-500">
        <WifiOff className="w-4 h-4" />
        <span className="text-sm">Нет подключения</span>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-2 text-green-600">
      <CheckCircle className="w-4 h-4" />
      <span className="text-sm">AI готов к работе</span>
    </div>
  );
};

export default AIStatus; 