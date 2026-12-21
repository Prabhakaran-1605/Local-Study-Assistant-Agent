import { useEffect, useState } from "react";

const api = async (url, options) => {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
};

export default function StudyAssistant() {
  const [documents, setDocuments] = useState([]);
  const [documentId, setDocumentId] = useState("");
  const [file, setFile] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [output, setOutput] = useState("");
  const [outputType, setOutputType] = useState("");
  const [busy, setBusy] = useState("");
  const [busySeconds, setBusySeconds] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    if (!documentId) {
      setMessages([]);
      return;
    }

    api(`/api/documents/${documentId}/messages`)
      .then(setMessages)
      .catch(requestError => setError(requestError.message));
  }, [documentId]);

  useEffect(() => {
    if (!busy) {
      setBusySeconds(0);
      return;
    }

    const timer = setInterval(() => {
      setBusySeconds(seconds => seconds + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [busy]);

  const loadDocuments = async () => {
    try {
      setDocuments(await api("/api/documents"));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const uploadDocument = async event => {
    event.preventDefault();

    if (!file) {
      setError("Choose a PDF or TXT file.");
      return;
    }

    setBusy("Uploading...");
    setError("");

    try {
      const form = new FormData();
      form.append("file", file);

      const created = await api("/api/documents", {
        method: "POST",
        body: form
      });

      setDocumentId(created.id);
      setFile(null);
      await loadDocuments();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  };

  const askQuestion = async event => {
    event.preventDefault();

    if (!documentId || !question.trim()) {
      return;
    }

    setBusy("Thinking...");
    setError("");

    try {
      const data = await api("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, message: question })
      });

      setMessages(current => [
        ...current,
        { role: "user", content: question },
        { role: "assistant", content: data.answer }
      ]);
      setQuestion("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  };

  const generateStudyContent = async type => {
    if (!documentId) {
      setError("Select a document first.");
      return;
    }

    setBusy(`Generating ${type}...`);
    setError("");
    setOutput("");
    setOutputType(type);

    try {
      const data = await api(`/api/documents/${documentId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type })
      });

      setOutput(data.content);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  };

  const selectDocument = document => {
    setDocumentId(document._id);
    setOutput("");
    setOutputType("");
  };

  const deleteDocument = async document => {
    const confirmed = window.confirm(`Delete "${document.title}"?`);
    if (!confirmed) {
      return;
    }

    setBusy("Deleting...");
    setError("");

    try {
      await api(`/api/documents/${document._id}`, { method: "DELETE" });
      setDocuments(current => current.filter(item => item._id !== document._id));

      if (documentId === document._id) {
        setDocumentId("");
        setMessages([]);
        setOutput("");
        setOutputType("");
        setQuestion("");
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  };

  const currentDocument = documents.find(document => document._id === documentId);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Private workspace</p>
          <h1>Study Assistant</h1>
        </div>
        <span className="status"><i /> Ollama local</span>
      </header>

      <div className="app-layout">
        <aside className="sidebar">
          <UploadSection
            file={file}
            busy={busy}
            onFileChange={setFile}
            onSubmit={uploadDocument}
          />

          <DocumentSection
            documents={documents}
            documentId={documentId}
            onSelect={selectDocument}
            onDelete={deleteDocument}
            busy={busy}
          />
        </aside>

        <main className="workspace">
          {error && <div className="error" role="alert">{error}</div>}

          <StudyToolbar
            documentTitle={currentDocument?.title}
            documentId={documentId}
            busy={busy}
            onGenerate={generateStudyContent}
          />

          {busy && (
            <div className="progress" role="status">
              <span className="spinner" />
              {busy} · {busySeconds}s elapsed
            </div>
          )}

          {output && (
            <GeneratedOutput
              output={output}
              type={outputType}
              onClose={() => {
                setOutput("");
                setOutputType("");
              }}
            />
          )}

          <ChatPanel
            documentId={documentId}
            messages={messages}
            question={question}
            busy={busy}
            onQuestionChange={setQuestion}
            onSubmit={askQuestion}
          />
        </main>
      </div>
    </div>
  );
}

function UploadSection({ file, busy, onFileChange, onSubmit }) {
  return (
    <section className="sidebar-section">
      <div className="section-heading"><h2>Study material</h2></div>
      <form onSubmit={onSubmit} className="upload-form">
        <label className="file-picker">
          <input
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            onChange={event => onFileChange(event.target.files?.[0] || null)}
          />
          <span>{file ? file.name : "Choose PDF or TXT"}</span>
        </label>
        <button className="primary-button" type="submit" disabled={busy || !file}>
          {busy === "Uploading..." ? "Uploading..." : "Upload"}
        </button>
      </form>
    </section>
  );
}

function DocumentSection({ documents, documentId, onSelect, onDelete, busy }) {
  return (
    <section className="sidebar-section document-section">
      <div className="section-heading">
        <h2>Documents</h2>
        <span className="count">{documents.length}</span>
      </div>

      {documents.length === 0 && (
        <p className="muted empty-state">Uploaded documents will appear here.</p>
      )}

      <div className="document-list">
        {documents.map(document => (
          <div
            className={`document-row ${documentId === document._id ? "active" : ""}`}
            key={document._id}
          >
            <button
              className="document document-select"
              onClick={() => onSelect(document)}
              title={document.title}
            >
              <span className="document-icon">DOC</span>
              <span className="document-name">{document.title}</span>
            </button>
            <button
              className="document-delete"
              onClick={() => onDelete(document)}
              disabled={Boolean(busy)}
              title={`Delete ${document.title}`}
              aria-label={`Delete ${document.title}`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function StudyToolbar({ documentTitle, documentId, busy, onGenerate }) {
  return (
    <section className="study-toolbar">
      <div className="current-document">
        <p className="toolbar-label">Current document</p>
        <strong>{documentTitle || "No document selected"}</strong>
      </div>
      <div className="actions" aria-label="Study tools">
        <button onClick={() => onGenerate("summary")} disabled={!documentId || busy}>Summary</button>
        <button onClick={() => onGenerate("flashcards")} disabled={!documentId || busy}>Flashcards</button>
        <button onClick={() => onGenerate("quiz")} disabled={!documentId || busy}>Quiz</button>
      </div>
    </section>
  );
}

function parseGeneratedJson(output) {
  const cleaned = output
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function GeneratedOutput({ output, type, onClose }) {
  const labels = {
    summary: { title: "Study summary", icon: "S", subtitle: "Key ideas, organized for review" },
    flashcards: { title: "Flashcards", icon: "F", subtitle: "Select a card to reveal the answer" },
    quiz: { title: "Knowledge quiz", icon: "Q", subtitle: "Choose an answer and check your understanding" }
  };
  const label = labels[type] || { title: "Generated study content", icon: "AI", subtitle: "Created from your document" };
  const json = type === "summary" ? null : parseGeneratedJson(output);

  return (
    <section className={`generated-content generated-${type}`}>
      <div className="generated-hero">
        <div className="generated-icon">{label.icon}</div>
        <div className="generated-heading">
          <p>AI study studio</p>
          <h2>{label.title}</h2>
          <span>{label.subtitle}</span>
        </div>
        <button className="close-output" onClick={onClose} aria-label="Close generated content">×</button>
      </div>

      {type === "flashcards" && Array.isArray(json)
        ? <FlashcardGrid cards={json} />
        : type === "quiz" && Array.isArray(json)
          ? <QuizList questions={json} />
          : type === "summary"
            ? <SummaryView output={output} />
            : <pre className="generated-fallback">{output}</pre>}
    </section>
  );
}

function SummaryView({ output }) {
  const lines = output.split("\n").map(line => line.trim()).filter(Boolean);

  return (
    <div className="summary-view">
      {lines.map((line, index) => {
        const bullet = /^[-*•]\s*/.test(line);
        const text = line.replace(/^[-*•]\s*/, "").replace(/^#{1,6}\s*/, "");
        const heading = /^#{1,6}\s/.test(line) || (!bullet && /:$/.test(text) && text.length < 70);

        if (heading) {
          return <h3 className="summary-heading" key={`${line}-${index}`}>{text.replace(/:$/, "")}</h3>;
        }

        if (bullet) {
          return (
            <div className="summary-point" key={`${line}-${index}`}>
              <span />
              <p>{text}</p>
            </div>
          );
        }

        return <p className="summary-paragraph" key={`${line}-${index}`}>{text}</p>;
      })}
    </div>
  );
}

function FlashcardGrid({ cards }) {
  const [flipped, setFlipped] = useState({});

  return (
    <div className="flashcard-grid">
      {cards.map((card, index) => (
        <button
          className={`flashcard ${flipped[index] ? "flipped" : ""}`}
          key={`${card.front}-${index}`}
          onClick={() => setFlipped(current => ({ ...current, [index]: !current[index] }))}
        >
          <span className="flashcard-number">{String(index + 1).padStart(2, "0")}</span>
          <span className="flashcard-side">{flipped[index] ? "Answer" : "Question"}</span>
          <strong>{flipped[index] ? card.back : card.front}</strong>
          <small>{flipped[index] ? "Tap to see question" : "Tap to reveal"}</small>
        </button>
      ))}
    </div>
  );
}

function QuizList({ questions }) {
  const [selected, setSelected] = useState({});

  return (
    <div className="quiz-list">
      {questions.map((question, questionIndex) => (
        <article className="quiz-card" key={`${question.question}-${questionIndex}`}>
          <div className="quiz-card-heading">
            <span>{String(questionIndex + 1).padStart(2, "0")}</span>
            <h3>{question.question}</h3>
          </div>
          <div className="quiz-options">
            {(question.options || []).map((option, optionIndex) => {
              const isSelected = selected[questionIndex] === option;
              const isAnswer = question.answer === option;
              const showResult = selected[questionIndex] !== undefined;
              const optionClass = showResult
                ? (isAnswer ? "correct" : isSelected ? "incorrect" : "")
                : (isSelected ? "selected" : "");

              return (
                <button
                  className={optionClass}
                  key={`${option}-${optionIndex}`}
                  onClick={() => setSelected(current => ({ ...current, [questionIndex]: option }))}
                >
                  <span>{String.fromCharCode(65 + optionIndex)}</span>
                  {option}
                </button>
              );
            })}
          </div>
          {selected[questionIndex] !== undefined && (
            <p className="quiz-explanation">
              <strong>{selected[questionIndex] === question.answer ? "Correct" : "Review"}:</strong> {question.explanation}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

function ChatPanel({ documentId, messages, question, busy, onQuestionChange, onSubmit }) {
  return (
    <section className="chat">
      <div className="chat-heading">
        <div className="chat-title">
          <span className="chat-avatar">AI</span>
          <div>
            <p className="toolbar-label">Document chat</p>
            <h2>Study companion</h2>
          </div>
        </div>
        <span className="chat-state"><i /> Ready</span>
      </div>

      <div className="messages" aria-live="polite">
        {!documentId && <div className="chat-empty">Upload or select a document to begin.</div>}
        {documentId && messages.length === 0 && (
          <div className="chat-empty chat-welcome">
            <span className="welcome-mark">AI</span>
            <strong>What would you like to understand?</strong>
            <p>Ask about concepts, definitions, examples, or summaries from your document.</p>
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`message-row ${message.role}`}>
            {message.role === "assistant" && <span className="message-avatar">AI</span>}
            <div className={`message ${message.role}`}>
              <span>{message.role === "user" ? "You" : "Study assistant"}</span>
              <p>{message.content}</p>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={onSubmit} className="ask">
        <div className="ask-input-wrap">
          <input
            value={question}
            onChange={event => onQuestionChange(event.target.value)}
            placeholder="Ask about this document..."
            disabled={!documentId || busy}
          />
          <button disabled={!documentId || busy || !question.trim()}>
            <span>{busy ? "..." : "↑"}</span>
            <b>{busy ? "Working" : "Send"}</b>
          </button>
        </div>
      </form>
    </section>
  );
}
