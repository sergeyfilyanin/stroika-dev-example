import React, { useState, useEffect, useRef } from 'react';
import { X, Trash2, Download, Eye, EyeOff, AlertCircle, Info, CheckCircle, AlertTriangle } from 'lucide-react';
import { logger, LogEntry } from '../services/loggerService';

interface LogViewerProps {
  isOpen: boolean;
  onClose: () => void;
}

const LogViewer: React.FC<LogViewerProps> = ({ isOpen, onClose }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [filter, setFilter] = useState<'all' | 'error' | 'warning' | 'info' | 'success'>('all');
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    // Загружаем существующие логи
    setLogs(logger.getLogs());

    // Подписываемся на новые логи
    const unsubscribe = logger.subscribe((newLog) => {
      setLogs(prev => [...prev, newLog]);
    });

    return unsubscribe;
  }, [isOpen]);

  useEffect(() => {
    if (autoScroll && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  const getLevelIcon = (level: LogEntry['level']) => {
    switch (level) {
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      default:
        return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getLevelColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'error':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800';
      default:
        return 'bg-blue-50 border-blue-200 text-blue-800';
    }
  };

  const filteredLogs = logs.filter(log => filter === 'all' || log.level === filter);

  const exportLogs = () => {
    const logText = filteredLogs
      .map(log => `[${log.timestamp.toISOString()}] [${log.level.toUpperCase()}] [${log.source || 'App'}] ${log.message}`)
      .join('\n');
    
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stroika-logs-${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearLogs = () => {
    logger.clearLogs();
    setLogs([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-4xl h-5/6 mx-4 flex flex-col">
        {/* Заголовок */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Логи приложения</h3>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setAutoScroll(!autoScroll)}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
              title={autoScroll ? 'Отключить автоскролл' : 'Включить автоскролл'}
            >
              {autoScroll ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
            <button
              onClick={exportLogs}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
              title="Экспорт логов"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={clearLogs}
              className="p-2 text-gray-600 hover:text-red-600 transition-colors"
              title="Очистить логи"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Фильтры */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <span className="text-sm font-medium text-gray-700">Фильтр:</span>
            {(['all', 'error', 'warning', 'info', 'success'] as const).map((level) => (
              <button
                key={level}
                onClick={() => setFilter(level)}
                className={`px-3 py-1 text-sm rounded-full transition-colors ${
                  filter === level
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {level === 'all' ? 'Все' : 
                 level === 'error' ? 'Ошибки' :
                 level === 'warning' ? 'Предупреждения' :
                 level === 'info' ? 'Инфо' : 'Успех'}
              </button>
            ))}
            <span className="text-sm text-gray-500">
              {filteredLogs.length} из {logs.length} записей
            </span>
          </div>
        </div>

        {/* Логи */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filteredLogs.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <Info className="w-8 h-8 mx-auto mb-2" />
              <p>Нет логов для отображения</p>
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className={`p-3 rounded-lg border ${getLevelColor(log.level)}`}
              >
                <div className="flex items-start space-x-3">
                  {getLevelIcon(log.level)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{log.message}</span>
                      <span className="text-xs opacity-75">
                        {log.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                    {log.source && (
                      <span className="text-xs opacity-75">Источник: {log.source}</span>
                    )}
                    {log.details && (
                      <details className="mt-2">
                        <summary className="text-xs cursor-pointer hover:opacity-75">
                          Детали
                        </summary>
                        <pre className="text-xs mt-1 p-2 bg-black bg-opacity-10 rounded overflow-x-auto">
                          {typeof log.details === 'object' 
                            ? JSON.stringify(log.details, null, 2)
                            : String(log.details)
                          }
                        </pre>
                      </details>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={logsEndRef} />
        </div>
      </div>
    </div>
  );
};

export default LogViewer; 