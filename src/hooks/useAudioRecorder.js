import { useCallback, useEffect, useRef, useState } from "react";
import AudioRecorder from "../services/audio/AudioRecorder";

export default function useAudioRecorder() {
  const recorderRef = useRef(null);
  const mountedRef = useRef(true);

  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // best-effort cleanup: stop recorder if still active
      if (recorderRef.current) {
        // stopRecording will stop tracks internally
        try {
          // don't await on unmount
          recorderRef.current.stopRecording().catch(() => {});
        } catch (e) {
          // ignore
        }
        recorderRef.current = null;
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    if (isRecording) return;

    setError(null);
    setAudioBlob(null);

    const recorder = new AudioRecorder();
    recorderRef.current = recorder;

    try {
      const stream = await recorder.requestPermission();
      // delegate creation/start to the service
      recorder.startRecording(stream);

      if (!mountedRef.current) {
        // if component unmounted while requesting, stop immediately
        try {
          await recorder.stopRecording();
        } catch (e) {}
        recorderRef.current = null;
        return;
      }

      setIsRecording(true);
    } catch (err) {
      setError(err && err.message ? err.message : String(err));
      recorderRef.current = null;
      setIsRecording(false);
    }
  }, [isRecording]);

  const stopRecording = useCallback(async () => {
    if (!recorderRef.current) return null;

    try {
      const blob = await recorderRef.current.stopRecording();
      recorderRef.current = null;
      if (mountedRef.current) {
        setAudioBlob(blob);
        setIsRecording(false);
      }
      return blob;
    } catch (err) {
      if (mountedRef.current) setError(err && err.message ? err.message : String(err));
      recorderRef.current = null;
      setIsRecording(false);
      return null;
    }
  }, []);

  return {
    isRecording,
    audioBlob,
    error,
    startRecording,
    stopRecording,
  };
}
