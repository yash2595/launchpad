import AudioRecorder from "../../services/audio/AudioRecorder";

const MicButton = () => {
  const handleClick = async () => {
    console.log("Microphone clicked");

    const recorder = new AudioRecorder();

    try {
      const stream = await recorder.requestPermission();
      // startRecording will create and start the MediaRecorder internally
      recorder.startRecording(stream);

      // Stop after 5 seconds and obtain the Blob
      setTimeout(async () => {
        try {
          const audioBlob = await recorder.stopRecording();
          console.log(audioBlob);
        } catch (err) {
          console.error("Failed to stop recording:", err);
        }
      }, 5000);
    } catch (err) {
      console.log("Microphone permission denied");
    }
  };

  return (
    <button
      type="button"
      className="mic-button"
      onClick={handleClick}
      aria-label="Microphone"
    >
      🎤
    </button>
  );
};

export default MicButton;
