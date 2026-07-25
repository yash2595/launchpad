import { useState } from "react";
import { Bot } from "lucide-react";
import "./AIWidget.css";
import ChatWindow from "./ChatWindow";

const AIWidget = () => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleOpen = () => setIsOpen((v) => !v);

  return (
    <>
      <button
        className="ai-widget-button"
        onClick={toggleOpen}
        aria-expanded={isOpen}
        aria-label="Toggle AI chat"
      >
        <Bot size={28} color="#ffffff" />
      </button>

      {isOpen && <ChatWindow onClose={() => setIsOpen(false)} />}
    </>
  );
};

export default AIWidget;
