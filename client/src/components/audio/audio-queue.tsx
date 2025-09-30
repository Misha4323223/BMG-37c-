import { useEffect, useRef, useState } from "react";

interface AudioChunk {
  id: string;
  audioUrl: string;
  order: number;
}

interface AudioQueueProps {
  messageId: string;
  chunks: AudioChunk[];
  onStart?: () => void;
  onEnd?: () => void;
  onChunkStart?: (chunkId: string) => void;
  onChunkEnd?: (chunkId: string) => void;
}

export default function AudioQueue({ 
  messageId,
  chunks,
  onStart,
  onEnd,
  onChunkStart,
  onChunkEnd
}: AudioQueueProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const hasStartedRef = useRef(false);
  const chunksRef = useRef<AudioChunk[]>([]);

  // Сбрасываем состояние при изменении messageId
  useEffect(() => {
    setCurrentChunkIndex(0);
    setIsPlaying(false);
    hasStartedRef.current = false;
    chunksRef.current = [];
    
    // Останавливаем текущее воспроизведение
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
  }, [messageId]);

  // Обновляем чанки и сортируем по order
  useEffect(() => {
    const sortedChunks = [...chunks].sort((a, b) => a.order - b.order);
    chunksRef.current = sortedChunks;
    
    // Если есть новые чанки и мы не играем, начинаем воспроизведение
    if (sortedChunks.length > 0 && !isPlaying && currentChunkIndex < sortedChunks.length) {
      playNextChunk();
    }
  }, [chunks]);

  const playNextChunk = async () => {
    const currentChunks = chunksRef.current;
    
    if (currentChunkIndex >= currentChunks.length || !audioRef.current) {
      // Все чанки воспроизведены
      setIsPlaying(false);
      onEnd?.();
      return;
    }

    const chunk = currentChunks[currentChunkIndex];
    const absoluteUrl = chunk.audioUrl.startsWith('http') 
      ? chunk.audioUrl 
      : `${window.location.origin}${chunk.audioUrl}`;

    try {
      // Callback при начале чанка
      if (!hasStartedRef.current) {
        onStart?.();
        hasStartedRef.current = true;
      }
      
      onChunkStart?.(chunk.id);
      
      // Устанавливаем источник и воспроизводим
      audioRef.current.src = absoluteUrl;
      audioRef.current.volume = 0.8;
      
      setIsPlaying(true);
      await audioRef.current.play();
      
      console.log(`🔊 Playing audio chunk ${chunk.order + 1}/${currentChunks.length} for message ${messageId}`);
      
    } catch (error) {
      console.error(`❌ Failed to play audio chunk ${chunk.id}:`, error);
      // Переходим к следующему чанку даже при ошибке
      onChunkEnd?.(chunk.id);
      setCurrentChunkIndex(prev => prev + 1);
    }
  };

  // Обработчик завершения воспроизведения чанка
  const handleChunkEnd = () => {
    const currentChunk = chunksRef.current[currentChunkIndex];
    if (currentChunk) {
      onChunkEnd?.(currentChunk.id);
    }
    
    // Переходим к следующему чанку
    setCurrentChunkIndex(prev => prev + 1);
  };

  // Автоматически воспроизводим следующий чанк при изменении индекса
  useEffect(() => {
    if (currentChunkIndex > 0 && currentChunkIndex < chunksRef.current.length) {
      playNextChunk();
    } else if (currentChunkIndex >= chunksRef.current.length && chunksRef.current.length > 0) {
      // Все чанки воспроизведены
      setIsPlaying(false);
      onEnd?.();
    }
  }, [currentChunkIndex]);

  // Обработка ошибок
  const handleError = (event: any) => {
    const audio = event.target;
    console.error(`❌ Audio chunk error:`, {
      error: audio?.error,
      src: audio?.src,
      currentChunkIndex
    });
    
    // Переходим к следующему чанку при ошибке
    handleChunkEnd();
  };

  return (
    <audio
      ref={audioRef}
      onEnded={handleChunkEnd}
      onError={handleError}
      style={{ display: 'none' }}
    />
  );
}
