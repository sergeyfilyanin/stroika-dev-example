import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Image as ImageIcon } from 'lucide-react';

interface ChatImageUploadProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  disabled?: boolean;
}

const ChatImageUpload: React.FC<ChatImageUploadProps> = ({
  images,
  onImagesChange,
  maxImages = 5,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newImages = acceptedFiles.map(file => URL.createObjectURL(file));
    onImagesChange([...images, ...newImages].slice(0, maxImages));
  }, [images, onImagesChange, maxImages]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp']
    },
    maxFiles: maxImages - images.length,
    disabled: images.length >= maxImages || disabled
  });

  const removeImage = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    onImagesChange(newImages);
  };

  const toggleUpload = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className="space-y-2">
      {/* Кнопка для открытия загрузчика */}
      <button
        type="button"
        onClick={toggleUpload}
        disabled={disabled || images.length >= maxImages}
        className={`flex items-center space-x-2 px-3 py-2 text-sm transition-colors ${
          images.length > 0
            ? 'text-green-600 hover:text-green-800 bg-green-50 border border-green-200 rounded'
            : 'text-gray-600 hover:text-gray-900'
        } disabled:opacity-50 disabled:cursor-not-allowed`}
        title="Добавить изображения"
      >
        <ImageIcon className="w-4 h-4" />
        <span>
          {images.length > 0 ? `Фото (${images.length})` : 'Добавить фото'} ({images.length}/{maxImages})
        </span>
      </button>

      {/* Область загрузки */}
      {isOpen && (
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
          {/* Предварительный просмотр изображений */}
          {images.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-medium text-gray-700">Выбранные изображения:</h4>
                <button
                  onClick={() => onImagesChange([])}
                  className="text-xs text-red-600 hover:text-red-800 transition-colors"
                >
                  Очистить все
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {images.map((image, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={image}
                      alt={`Изображение ${index + 1}`}
                      className="w-full h-20 object-cover rounded-lg border border-gray-300"
                    />
                    <button
                      onClick={() => removeImage(index)}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Удалить изображение"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Область перетаскивания - показываем если можно добавить еще изображения */}
          {images.length < maxImages && (
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${
                isDragActive
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-300 hover:border-gray-400'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <input {...getInputProps()} />
              <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
              {isDragActive ? (
                <p className="text-primary-600">Отпустите файлы здесь...</p>
              ) : (
                <div>
                  <p className="text-gray-600 mb-1">
                    Перетащите изображения сюда или нажмите для выбора
                  </p>
                  <p className="text-xs text-gray-500">
                    Поддерживаются: JPG, PNG, GIF, WebP. Можно отправить без текста.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Кнопка закрытия */}
          <div className="mt-3 flex justify-end">
            <button
              onClick={toggleUpload}
              className="text-sm text-gray-600 hover:text-gray-800 transition-colors"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatImageUpload; 