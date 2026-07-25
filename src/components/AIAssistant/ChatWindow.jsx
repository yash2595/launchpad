import MicButton from "./MicButton";

const ChatWindow = ({ onClose }) => {
  return (
    <div className="ai-chat-overlay">
      <div className="ai-chat-window">
        <header className="ai-chat-header">
          <h2 className="ai-chat-title">AI Assistant</h2>
          <button
            type="button"
            className="ai-chat-close"
            onClick={() => onClose && onClose()}
            aria-label="Close chat"
          >
            ×
          </button>
        </header>

        <div className="ai-chat-body">
          <p>Welcome! How can I help you today?</p>
        </div>

        <footer className="ai-chat-footer">
          <MicButton />
        </footer>
      </div>
    </div>
  );
};

export default ChatWindow;
