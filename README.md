# Local AI Study Assistant

A full-stack MERN study application that runs AI features locally through Ollama. Upload PDF or TXT study material, store documents and chat history in MongoDB, and generate summaries, flashcards, quizzes, and document-aware answers.

## Features

- PDF and TXT document upload
- PDF text extraction and TXT reading
- MongoDB document and chat history storage
- Local Ollama/Llama responses
- Document-aware chat
- AI summary generation
- Interactive flashcards
- Interactive quiz with answer feedback
- Document deletion
- Responsive desktop, tablet, and mobile interface
- No Gemini or paid AI API required for local usage

## Technology stack

- Frontend: React and Vite
- Backend: Node.js, Express
- Database: MongoDB Community Edition or MongoDB Atlas
- Local AI: Ollama with a Llama model
- PDF parsing: `pdf-parse`

## Project structure

```text
AI Project/
|-- package.json                 Root scripts
|-- client/
|   |-- package.json
|   |-- src/
|   |   |-- main.jsx             React entry point
|   |   |-- styles.css
|   |   `-- components/
|   |       `-- StudyAssistant.jsx
|   `-- vite.config.js
`-- server/
    |-- package.json
    |-- index.js                 Express API and Ollama integration
    |-- .env                     Local environment configuration
    `-- .env.example
```

## Prerequisites

Install or verify:

1. Node.js 18 or newer
2. npm
3. MongoDB Community Server
4. Ollama for Windows
5. PowerShell

Check Node and npm:

```powershell
node --version
npm.cmd --version
```

Check MongoDB:

```powershell
Get-Service -Name MongoDB -ErrorAction SilentlyContinue
Test-NetConnection 127.0.0.1 -Port 27017 -InformationLevel Quiet
```

Check Ollama:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" --version
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" list
```

If Ollama is not available in PATH, using the full executable path is expected on many Windows installations.

## 1. Download the project

Open the project directory:

```powershell
cd "C:\Users\Prabhakaran\OneDrive\Desktop\AI Project"
```

## 2. Install dependencies

Install root, backend, and frontend dependencies:

```powershell
npm.cmd run install:all
```

If npm reports an execution-policy error for `npm.ps1`, use `npm.cmd` as shown above.

Alternatively, install separately:

```powershell
npm.cmd install
npm.cmd --prefix server install
npm.cmd --prefix client install
```

## 3. Start MongoDB

If MongoDB is installed as the `MongoDB` Windows service, start/check it:

```powershell
Start-Service MongoDB
Get-Service MongoDB
```

If MongoDB is not a Windows service, create a local data directory and run MongoDB manually:

```powershell
cd "C:\Users\Prabhakaran\OneDrive\Desktop\AI Project"
New-Item -ItemType Directory -Force .mongo-data
mongod --dbpath ".mongo-data"
```

Keep that terminal open if MongoDB is running manually.

For a MongoDB Atlas connection, use an Atlas URI instead of the local URI and allow the current machine/network according to Atlas Network Access rules.

## 4. Install and run Ollama

Start Ollama:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" serve
```

If Ollama Desktop is already running the service, `serve` may report that the address is already in use. That is normally acceptable.

Download the configured Llama model:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" pull llama3.2
```

Verify installed models:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" list
```

Verify the Ollama API:

```powershell
Invoke-RestMethod "http://127.0.0.1:11434/api/tags"
```

Optional model test:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" run llama3.2 "Reply with exactly OK"
```

Keep Ollama running while using the application.

## 5. Configure the backend

Copy the example file if `server/.env` does not exist:

```powershell
Copy-Item "server\.env.example" "server\.env"
```

Expected local configuration:

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/study-assistant
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
```

Configuration notes:

- `PORT`: Express backend port.
- `MONGODB_URI`: local or Atlas MongoDB connection string.
- `OLLAMA_URL`: Ollama API base URL.
- `OLLAMA_MODEL`: an Ollama model name shown by `ollama list`.

Do not commit `server/.env` or API/database secrets. [`.gitignore`](/C:/Users/Prabhakaran/OneDrive/Desktop/AI%20Project/.gitignore) should continue excluding environment files.

To use another installed Ollama model, set `OLLAMA_MODEL` to its exact name, for example:

```dotenv
OLLAMA_MODEL=llama3.2
```

## 6. Run the application

From the project root:

```powershell
cd "C:\Users\Prabhakaran\OneDrive\Desktop\AI Project"
npm.cmd run dev
```

This starts:

- Express backend on `http://localhost:5000`
- Vite frontend on `http://localhost:5173` if it is available

Vite will select another port if 5173 is occupied. Read the terminal for the actual URL, commonly `http://localhost:5174/`.

Run separately if needed:

```powershell
npm.cmd --prefix server run dev
npm.cmd --prefix client run dev
```

Open the URL printed by Vite.

## 7. Verify the backend

Health check:

```powershell
Invoke-RestMethod "http://localhost:5000/api/health"
```

Expected response:

```json
{
  "status": "ok"
}
```

If MongoDB is unavailable, the backend will log a MongoDB connection error and will not start.

## 8. Use the application

1. Open the Vite URL.
2. Select a PDF or TXT file.
3. Click **Upload**.
4. Select the uploaded document from the Documents list.
5. Ask a question, or use Summary, Flashcards, or Quiz.
6. To remove the document and its chat history, use the document delete control.

Supported upload types:

- PDF: `application/pdf`
- Text: `text/plain`

The maximum upload size is currently 15 MB.

## API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Server health |
| GET | `/api/documents` | List documents |
| POST | `/api/documents` | Upload PDF/TXT |
| DELETE | `/api/documents/:id` | Delete document and chat history |
| GET | `/api/documents/:id/messages` | Load document chat |
| POST | `/api/chat` | Ask a document-aware question |
| POST | `/api/documents/:id/generate` | Generate summary, flashcards, or quiz |

## Production build

Build the React frontend:

```powershell
npm.cmd --prefix client run build
```

The build output is written to `client/dist`.

Check backend syntax:

```powershell
node --check server/index.js
```

## Troubleshooting

### Ollama cannot be reached

Symptoms:

```text
Cannot reach Ollama at http://127.0.0.1:11434
```

Check:

```powershell
Test-NetConnection 127.0.0.1 -Port 11434 -InformationLevel Quiet
Invoke-RestMethod "http://127.0.0.1:11434/api/tags"
```

If needed, start Ollama:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" serve
```

### Model is missing

Check:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" list
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" pull llama3.2
```

Ensure `OLLAMA_MODEL` in `server/.env` exactly matches an installed model name (without assumptions about aliases).

### MongoDB cannot connect

Check the port:

```powershell
Test-NetConnection 127.0.0.1 -Port 27017 -InformationLevel Quiet
```

If the Windows service exists:

```powershell
Get-Service MongoDB
Start-Service MongoDB
```

Confirm `MONGODB_URI` in `server/.env` matches the database instance.

### Frontend is on another port

Vite prints the actual port when it starts. For example:

- `5173` occupied
- Vite starts on `5174`
- Open the URL printed in the terminal

### Port 5000 is already occupied

Stop or identify the process using port 5000, or change `PORT` in `server/.env` and update the Vite proxy in `client/vite.config.js` if necessary.

### Answers are slow

Local generation depends on CPU/GPU/RAM. Try:

- A shorter document or a smaller Ollama model
- Closing memory-heavy applications
- Keeping Ollama running before starting generation
- Waiting for the model to finish loading on the first request

## Local-only security and privacy

Local Ollama usage keeps AI inference on the local machine. MongoDB may still contain uploaded document text and chat history, so protect the machine/database appropriately.

The application is currently configured for local development, not as a public production deployment. Publishing it publicly requires a production MongoDB setup, backend hosting, authentication, rate limiting, upload limits, and an appropriate hosted/local AI access strategy.
