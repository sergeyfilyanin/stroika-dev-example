export interface LogEntry {
  id: string;
  timestamp: Date;
  level: 'info' | 'warning' | 'error' | 'success';
  message: string;
  details?: any;
  source?: string;
}

type LogListener = (log: LogEntry) => void;

class LoggerService {
  private logs: LogEntry[] = [];
  private listeners: LogListener[] = [];
  private maxLogs = 100;

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private addLog(level: LogEntry['level'], message: string, details?: any, source?: string) {
    const log: LogEntry = {
      id: this.generateId(),
      timestamp: new Date(),
      level,
      message,
      details,
      source
    };

    this.logs.push(log);
    
    // Ограничиваем количество логов
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Уведомляем слушателей
    this.listeners.forEach(listener => listener(log));

    // Также выводим в консоль
    const consoleMethod = level === 'error' ? 'error' : 
                         level === 'warning' ? 'warn' : 
                         level === 'success' ? 'log' : 'info';
    
    console[consoleMethod](`[${source || 'App'}] ${message}`, details || '');
  }

  info(message: string, details?: any, source?: string) {
    this.addLog('info', message, details, source);
  }

  warning(message: string, details?: any, source?: string) {
    this.addLog('warning', message, details, source);
  }

  error(message: string, details?: any, source?: string) {
    this.addLog('error', message, details, source);
  }

  success(message: string, details?: any, source?: string) {
    this.addLog('success', message, details, source);
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  clearLogs() {
    this.logs = [];
    this.listeners.forEach(listener => listener({
      id: 'clear',
      timestamp: new Date(),
      level: 'info',
      message: 'Logs cleared'
    }));
  }

  subscribe(listener: LogListener) {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  // Специальные методы для разных частей приложения
  ai(message: string, details?: any) {
    this.info(message, details, 'AI Service');
  }

  aiError(message: string, details?: any) {
    this.error(message, details, 'AI Service');
  }

  storage(message: string, details?: any) {
    this.info(message, details, 'Storage Service');
  }

  storageError(message: string, details?: any) {
    this.error(message, details, 'Storage Service');
  }

  ui(message: string, details?: any) {
    this.info(message, details, 'UI Component');
  }

  uiError(message: string, details?: any) {
    this.error(message, details, 'UI Component');
  }
}

export const logger = new LoggerService(); 