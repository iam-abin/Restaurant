# Knowledge Base & RAG Chatbot Flow

This document explains, in simple step-by-step terms, how the **Knowledge Base** and **LangChain + Qdrant RAG Chatbot** work end-to-end across the frontend, backend, MongoDB, Qdrant Vector DB, and Gemini.

---

## 1. Big Picture

Instead of letting an AI guess answers, the system works like an **open-book exam**:

1. **SuperAdmin feeds the book** (documents, FAQs, policies, `.txt`/`.md` uploads, and synced branch/menu info) into the Knowledge Base.
2. **LangChain splits each document into chunks** (`RecursiveCharacterTextSplitter`) and converts them into vectors using Gemini embeddings (`GoogleGenerativeAIEmbeddings`).
3. **Vectors are stored in Qdrant Vector DB** (`@langchain/qdrant` + `@qdrant/js-client-rest`), while MongoDB (`knowledge_documents`) stores the editable document metadata.
4. **When a customer asks a doubt** in the chat widget, LangChain searches Qdrant for the closest active chunks, sends them with the question to Gemini (`ChatGoogleGenerativeAI`), and returns a grounded answer with source citations.

Gemini API key (`GEMINI_API_KEY`) and model (`GEMINI_MODEL`) as well as Qdrant settings (`QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION_NAME`) are configured in the backend `.env` file.

---

## 2. Step-by-Step: How SuperAdmin Manages the Knowledge Base

Only a **SuperAdmin** (`knowledge_base:read` / `knowledge_base:manage` permissions) can access `/admin/knowledge-base`.

1. **View KB & Qdrant Status:** Opens `/admin/knowledge-base` to see active documents, Qdrant vector count, and collection name.
2. **Add or Upload Documents (`POST /api/v1/chatbot/admin/knowledge-base` & `POST .../parse-file`):** Write content directly or import **`.pdf`**, **`.txt`**, **`.md`**, **`.doc` / `.docx`**, or **`.csv`** files via `KnowledgeDocumentModal`. Extracted CSV rows and document text can be reviewed before saving & indexing into Qdrant.
3. **Load Starter FAQs (`POST /api/v1/chatbot/admin/knowledge-base/seed-starter`):** Inserts default platform FAQs (payments, order tracking, branch hours, support tickets, security).
4. **Sync Branches & Menu (`POST /api/v1/chatbot/admin/knowledge-base/sync-catalog`):** Reads active restaurants and dishes from MongoDB and indexes two synced Knowledge Base documents.
5. **Edit, Pause/Resume, Delete, or Re-index:**
   - **Edit (`PATCH .../:docId`):** Updates MongoDB metadata and re-indexes that document in Qdrant.
   - **Active Switch (`PATCH .../:docId` with `isActive`):** Updates `metadata.isActive` directly in Qdrant (`setPayload`) without re-embedding.
   - **Delete (`DELETE .../:docId`):** Deletes the document from MongoDB and deletes all matching vector points in Qdrant.
   - **Re-index RAG (`POST .../reindex`):** Re-embeds and upserts all Knowledge Base documents into Qdrant.

---

## 3. Step-by-Step: How Indexing Works (`RagPipelineHelper.indexDocument`)

1. Saves document metadata in MongoDB (`knowledge_documents`).
2. Splits text into overlapping chunks (`chunkSize: 600`, `chunkOverlap: 100`) using LangChain `RecursiveCharacterTextSplitter`.
3. Generates vector embeddings using LangChain `GoogleGenerativeAIEmbeddings` (`gemini-embedding-001`).
4. Ensures the Qdrant collection (`restro_knowledge_base`) exists with matching vector dimensions, Cosine distance, and payload indexes on `metadata.documentId` and `metadata.isActive`.
5. Deletes any previous Qdrant points for that `documentId` and upserts the new `Document` vectors via LangChain `QdrantVectorStore`.

---

## 4. Step-by-Step: How a Customer Asks a Question (`RagPipelineHelper.askQuestion`)

1. Customer opens **Ask Assistant** (`CustomerChatbotWidget`) and sends a question (`POST /api/v1/chatbot/ask`).
2. LangChain `QdrantVectorStore.similaritySearchWithScore` embeds the query and searches Qdrant for the top 4 chunks matching `metadata.isActive = true`.
3. If no chunks pass the similarity threshold (`0.25`), the assistant explains that no matching knowledge base info was found and suggests raising a support ticket / contacting support.
4. Otherwise, LangChain builds a prompt (`ChatPromptTemplate`) containing the retrieved chunks + recent chat turns and pipes it through `ChatGoogleGenerativeAI` + `StringOutputParser` (`prompt.pipe(llm).pipe(parser)`).
5. The backend returns `{ answer, sources, confidence, mode: 'gemini-rag', vectorStore: 'qdrant', suggestedQuestions }`.

---

## 5. Key Files Reference

- **Frontend Customer Chat:** `frontend/src/components/chatbot/CustomerChatbotWidget.tsx`
- **Frontend SuperAdmin KB Console:** `frontend/src/pages/admin/KnowledgeBase.tsx`
- **Frontend Document Modal:** `frontend/src/components/admin/KnowledgeDocumentModal.tsx`
- **Backend Routes & Controller:** `backend/src/routes/chatbot.routes.ts`, `backend/src/controllers/chatbot.controller.ts`
- **Backend Service & LangChain RAG Helper:** `backend/src/services/chatbot.service.ts`, `backend/src/helpers/rag-pipeline.helper.ts`, `backend/src/helpers/knowledge-seed.helper.ts`
