import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import multer from "multer";
import pdf from "pdf-parse";
import { fileURLToPath } from "node:url";
import path from "node:path";

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(serverDirectory, ".env") });

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const allowed = ["application/pdf", "text/plain"];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PDF and TXT files are supported."));
  }
});

const documentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  text: { type: String, required: true },
  fileType: String,
  createdAt: { type: Date, default: Date.now }
});

const chatSchema = new mongoose.Schema({
  document: { type: mongoose.Schema.Types.ObjectId, ref: "Document", required: true },
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const Document = mongoose.model("Document", documentSchema);
const Chat = mongoose.model("Chat", chatSchema);

const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2";
const CONTEXT_LIMIT = 14000;

async function ollamaPrompt(system, prompt, options = {}) {
  let response;
  try {
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5 * 60 * 1000),
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        options: {
          temperature: options.temperature ?? 0.3,
          num_predict: options.numPredict ?? 700
        },
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt }
        ]
      })
    });
  } catch (error) {
    if (error?.name === "TimeoutError") {
      throw new Error("Ollama took too long to respond. Try a shorter document or smaller model.");
    }
    throw new Error(`Cannot reach Ollama at ${OLLAMA_URL}. Start Ollama and ensure it is running.`);
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Ollama request failed (${response.status}). Is model "${OLLAMA_MODEL}" installed?`);
  }
  return data.message?.content || "";
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.get("/api/documents", async (_req, res, next) => {
  try {
    const documents = await Document.find({}, "title fileType createdAt").sort({ createdAt: -1 });
    res.json(documents);
  } catch (error) { next(error); }
});

app.post("/api/documents", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Choose a PDF or TXT file." });
    let text;
    if (req.file.mimetype === "application/pdf") text = (await pdf(req.file.buffer)).text;
    else text = req.file.buffer.toString("utf8");
    text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").trim();
    if (!text) return res.status(400).json({ error: "No readable text was found." });
    const document = await Document.create({
      title: req.file.originalname,
      fileType: req.file.mimetype,
      text
    });
    res.status(201).json({ id: document._id, title: document.title });
  } catch (error) { next(error); }
});

app.delete("/api/documents/:id", async (req, res, next) => {
  try {
    const document = await Document.findByIdAndDelete(req.params.id);
    if (!document) {
      const error = new Error("Document not found.");
      error.status = 404;
      throw error;
    }

    await Chat.deleteMany({ document: req.params.id });
    res.status(200).json({ deletedId: req.params.id });
  } catch (error) { next(error); }
});

async function getDocument(id) {
  const document = await Document.findById(id);
  if (!document) {
    const error = new Error("Document not found.");
    error.status = 404;
    throw error;
  }
  return document;
}

app.post("/api/chat", async (req, res, next) => {
  try {
    const { documentId, message } = req.body;
    if (!documentId || !message?.trim()) return res.status(400).json({ error: "Document and message are required." });
    const document = await getDocument(documentId);
    await Chat.create({ document: documentId, role: "user", content: message.trim() });
    const history = await Chat.find({ document: documentId }).sort({ createdAt: 1 }).limit(12);
    const context = document.text.slice(0, CONTEXT_LIMIT);
    const answer = await ollamaPrompt(
      "You are a study assistant. Answer only using the supplied study material unless the user explicitly asks general information. If the material is insufficient, say so.",
      `STUDY MATERIAL:\n${context}\n\nCONVERSATION:\n${history.map(m => `${m.role}: ${m.content}`).join("\n")}`
    );
    await Chat.create({ document: documentId, role: "assistant", content: answer });
    res.json({ answer });
  } catch (error) { next(error); }
});

app.get("/api/documents/:id/messages", async (req, res, next) => {
  try {
    await getDocument(req.params.id);
    const messages = await Chat.find({ document: req.params.id }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (error) { next(error); }
});

app.post("/api/documents/:id/generate", async (req, res, next) => {
  try {
    const { type } = req.body;
    if (!["summary", "flashcards", "quiz"].includes(type)) return res.status(400).json({ error: "Invalid generation type." });
    const document = await getDocument(req.params.id);
    const prompts = {
      summary: "Create a clear structured summary with headings and key takeaways.",
      flashcards: 'Create 10 study flashcards. Return valid JSON only as an array of {"front":"...","back":"..."} objects.',
      quiz: 'Create 5 multiple-choice questions. Return valid JSON only as an array of {"question":"...","options":["..."],"answer":"...","explanation":"..."} objects.'
    };
    const answer = await ollamaPrompt(
      "Use only the supplied study material. Follow the requested format exactly.",
      `${prompts[type]}\n\nSTUDY MATERIAL:\n${document.text.slice(0, 8000)}`,
      { temperature: type === "summary" ? 0.2 : 0.3, numPredict: type === "summary" ? 700 : 1200 }
    );
    res.json({ type, content: answer });
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({ error: error.message || "Server error" });
});

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/study-assistant")
  .then(() => app.listen(port, () => console.log(`Study Assistant server running at http://localhost:${port}`)))
  .catch(error => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
