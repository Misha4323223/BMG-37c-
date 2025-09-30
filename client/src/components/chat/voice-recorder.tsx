import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface VoiceRecorderProps {
  onTranscriptionComplete: (text: string) => void;
  disabled?: boolean;
}

export default function VoiceRecorder({ onTranscriptionComplete, disabled }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      console.log('🎤 Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      console.log('✅ Microphone access granted');
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        console.log('🎙️ Recording stopped, processing...');
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        
        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
        
        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      console.log('🔴 Recording started');
    } catch (error) {
      console.error('❌ Error starting recording:', error);
      alert('Не удалось получить доступ к микрофону. Проверьте разрешения браузера.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      console.log('⏹️ Stopping recording...');
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsTranscribing(true);
    
    try {
      console.log('📤 Uploading audio for transcription...');
      console.log('📊 Audio size:', audioBlob.size, 'bytes');
      
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');

      const response = await fetch('/api/transcribe-audio', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.success && result.text) {
        console.log('✅ Transcription received:', result.text);
        onTranscriptionComplete(result.text);
      } else {
        console.error('❌ Transcription failed:', result);
        alert('Не удалось распознать речь. Попробуйте ещё раз.');
      }
    } catch (error) {
      console.error('❌ Error transcribing audio:', error);
      alert('Ошибка при распознавании речи. Попробуйте ещё раз.');
    } finally {
      setIsTranscribing(false);
    }
  };

  if (isTranscribing) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled
        className="text-blue-400 p-2"
        data-testid="button-transcribing"
      >
        <Loader2 className="h-5 w-5 animate-spin" />
      </Button>
    );
  }

  if (isRecording) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={stopRecording}
        className="text-red-400 hover:text-red-300 bg-red-900/20 hover:bg-red-900/30 p-2 animate-pulse"
        data-testid="button-stop-recording"
        title="Остановить запись"
      >
        <Square className="h-5 w-5" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={startRecording}
      disabled={disabled}
      className="text-blue-400 hover:text-blue-300 hover:bg-blue-900/20 p-2"
      data-testid="button-start-recording"
      title="Начать запись"
    >
      <Mic className="h-5 w-5" />
    </Button>
  );
}
