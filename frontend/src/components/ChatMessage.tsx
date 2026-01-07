import React from 'react';
import { User, Bot, FileText } from 'lucide-react';
import { ChatMessage as ChatMessageType } from '../types';
import { getFullImageUrl, createImageErrorHandler } from '../utils/imageUtils';

interface ChatMessageProps {
  message: ChatMessageType;
  onSaveAsDocument?: (messageId: string, content: string) => void;
}

const ChatMessageComponent: React.FC<ChatMessageProps> = ({ message, onSaveAsDocument }) => {
  // Защита от ошибок
  if (!message) {
    return null;
  }
  
  const isUser = message.role === 'user';
  
  const handleSaveAsDocument = () => {
    if (onSaveAsDocument) {
      onSaveAsDocument(message.id, message.content);
    }
  };
  
  return (
    <div className={`flex mb-6 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex items-start space-x-3 ${isUser ? 'max-w-[75%] flex-row-reverse space-x-reverse' : 'max-w-[90%]'}`}>
        <div className="flex flex-col items-center">
          <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center shadow-md ${
            isUser ? 'bg-gradient-to-br from-blue-500 to-blue-600' : 'bg-gradient-to-br from-gray-700 to-gray-800'
          }`}>
            {isUser ? (
              <User className="w-5 h-5 text-white" />
            ) : (
              <Bot className="w-5 h-5 text-white" />
            )}
          </div>
          <span className="text-xs text-gray-500 mt-1 font-medium">
            {isUser ? 'Вы' : 'AI'}
          </span>
        </div>
        
        <div className={`rounded-2xl px-4 py-3 shadow-md min-w-0 flex-1 ${
          isUser 
            ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white' 
            : 'bg-white border border-gray-200 text-gray-900'
        }`}>
          <p className="text-sm whitespace-pre-wrap leading-relaxed break-words chat-message-content">{message.content}</p>
          
          {message.images && message.images.length > 0 && (
            <div className="mt-2 space-y-2">
              {message.images.map((image, index) => (
                <img
                  key={index}
                  src={getFullImageUrl(image)}
                  alt={`Изображение ${index + 1}`}
                  className="rounded max-w-full h-auto"
                  onError={createImageErrorHandler(`chat-image-${index + 1}`)}
                />
              ))}
            </div>
          )}
          
          {/* Кнопка сохранения как документ для сообщений AI */}
          {!isUser && onSaveAsDocument && (
            <div className="mt-3 flex justify-end">
              <button
                onClick={handleSaveAsDocument}
                className="flex items-center space-x-1 text-xs text-blue-600 hover:text-blue-800 transition-colors bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg"
                title="Сохранить как документ"
              >
                <FileText className="w-3 h-3" />
                <span>Сохранить как документ</span>
              </button>
            </div>
          )}
          
          <p className={`text-xs mt-2 opacity-70 ${
            isUser ? 'text-blue-100' : 'text-gray-500'
          }`}>
            {message.timestamp ? new Date(message.timestamp).toLocaleTimeString('ru-RU', {
              hour: '2-digit',
              minute: '2-digit'
            }) : 'Только что'}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ChatMessageComponent; 