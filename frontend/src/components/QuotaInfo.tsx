import React from 'react';
import { AlertCircle, ExternalLink, CreditCard, Clock } from 'lucide-react';

interface QuotaInfoProps {
  errorType?: 'insufficient_quota' | 'rate_limit_exceeded' | 'quota_exceeded';
  onClose?: () => void;
}

const QuotaInfo: React.FC<QuotaInfoProps> = ({ errorType, onClose }) => {
  const getErrorInfo = () => {
    switch (errorType) {
      case 'insufficient_quota':
        return {
          title: 'Превышена квота API',
          description: 'Ваш баланс OpenAI исчерпан. Необходимо пополнить аккаунт.',
          icon: <CreditCard className="w-5 h-5" />,
          color: 'bg-red-50 border-red-200 text-red-800',
          solutions: [
            'Перейдите на https://platform.openai.com/account/billing',
            'Пополните баланс аккаунта',
            'Проверьте текущий баланс и использование',
            'Рассмотрите переход на другой тарифный план'
          ]
        };
      case 'rate_limit_exceeded':
        return {
          title: 'Превышен лимит запросов',
          description: 'Слишком много запросов в короткий промежуток времени.',
          icon: <Clock className="w-5 h-5" />,
          color: 'bg-yellow-50 border-yellow-200 text-yellow-800',
          solutions: [
            'Подождите 1-2 минуты перед следующим запросом',
            'Уменьшите частоту отправки сообщений',
            'Используйте более короткие сообщения',
            'Проверьте лимиты вашего тарифного плана'
          ]
        };
      default:
        return {
          title: 'Проблема с API',
          description: 'Возникла ошибка при обращении к OpenAI API.',
          icon: <AlertCircle className="w-5 h-5" />,
          color: 'bg-orange-50 border-orange-200 text-orange-800',
          solutions: [
            'Проверьте правильность API ключа',
            'Убедитесь, что у вас есть доступ к API',
            'Проверьте статус сервиса OpenAI',
            'Попробуйте позже'
          ]
        };
    }
  };

  const errorInfo = getErrorInfo();

  return (
    <div className={`p-4 rounded-lg border ${errorInfo.color}`}>
      <div className="flex items-start space-x-3">
        {errorInfo.icon}
        <div className="flex-1">
          <h4 className="font-medium mb-1">{errorInfo.title}</h4>
          <p className="text-sm mb-3">{errorInfo.description}</p>
          
          <div className="space-y-2">
            <h5 className="text-sm font-medium">Рекомендации:</h5>
            <ul className="text-sm space-y-1">
              {errorInfo.solutions.map((solution, index) => (
                <li key={index} className="flex items-start space-x-2">
                  <span className="text-xs mt-1">•</span>
                  <span>{solution}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 flex items-center space-x-3">
            <a
              href="https://platform.openai.com/account/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-800 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Открыть биллинг OpenAI</span>
            </a>
            
            {onClose && (
              <button
                onClick={onClose}
                className="text-sm text-gray-600 hover:text-gray-800 transition-colors"
              >
                Закрыть
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuotaInfo; 