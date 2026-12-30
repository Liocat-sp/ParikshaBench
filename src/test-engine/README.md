# Standalone Test Engine (`src/test-engine/`)

Everything required to run the computer-based exam engine lives inside this single folder — with **zero imports outside `src/test-engine/`**, zero database/Firebase coupling, and zero portal UI dependencies.

You can use it in three ways from this exact same codebase:

## 1. Copy into any React / Vite / Next.js app
Copy the entire `src/test-engine/` directory into your project and install peer deps:
```bash
npm install react react-dom lucide-react katex
```
Import CSS once in your app entry:
```ts
import './test-engine/styles.css';
```
Render the engine directly:
```tsx
import { ExamEngineView, calculateTestResult } from './test-engine';

<ExamEngineView
  test={myTest}
  candidateName="Aarav Sharma"
  initialLanguage="en"
  cameraEnabled={false}
  userId="student_42"
  onFinish={(payload) => {
    const result = calculateTestResult(myTest, payload.answers, payload.timings);
    console.log(result, payload.events);
  }}
/>
```

## 2. Use only the headless logic (no UI)
Import pure functions directly from `./core/*` (scoring, proctoring, math expression parser, rich-text parser, languages, controller, and postMessage protocol):
```ts
import {
  createInitialEngineState,
  saveAnswerState,
  navigateState,
  buildSubmitPayload,
} from './test-engine';
```

## 3. Deploy separately & embed via `<iframe>`
Build output includes both the portal and the standalone engine page:
- **Standalone HTML**: `/embed.html`
- **Same-app embed URL**: `/?embed=1`

Embed it in any website (React, Vue, WordPress, plain HTML):
```html
<iframe
  id="exam-frame"
  src="https://YOUR-ENGINE-HOST/embed.html?parentOrigin=https://YOUR-SITE.com"
  allow="fullscreen; camera"
  style="width: 100%; height: 100vh; border: 0;"
></iframe>
```

### Host ↔ Engine `postMessage` Protocol (`v1.0.0`)
Channel: `parikshabench:test-engine`

Using the bundled helper:
```ts
import { createIframeEngineClient } from './test-engine';

const iframe = document.getElementById('exam-frame') as HTMLIFrameElement;
const client = createIframeEngineClient(iframe, {
  engineOrigin: 'https://YOUR-ENGINE-HOST',
  onReady: () => {
    client.init({
      test: myTestJson,
      candidateName: 'Aarav Sharma',
      initialLanguage: 'en',
      userId: 'student_42',
    });
  },
  onViolation: (ev) => console.log('Proctor event:', ev),
  onProgress: (prog) => console.log('Progress:', prog),
  onSubmit: (submission) => {
    // Contains answers, timings, proctoring events, integrityScore, and graded analytics
    console.log('Final submission:', submission);
  },
});
```

#### Inbound commands (Host → Engine)
- `ENGINE_INIT` — sends `{ test, candidateName?, initialLanguage?, cameraEnabled?, userId?, attemptId?, requireStartClick?, heartbeatIntervalSec? }`
- `ENGINE_SET_LANGUAGE` — live-switches language `{ language: 'hi' }`
- `ENGINE_FORCE_SUBMIT` — terminates and submits immediately `{ reason?: string }`
- `ENGINE_PING` — health check `{ nonce?: string }`

#### Outbound events (Engine → Host)
- `ENGINE_READY` — sent immediately when iframe boots
- `ENGINE_STARTED` — sent once exam timer starts
- `ENGINE_PROGRESS` — periodic heartbeat (`remainingSec`, `answeredCount`, `strikes`)
- `ENGINE_VIOLATION` — streamed live on every anti-cheat event
- `ENGINE_SUBMIT` — final graded result + raw responses + full proctoring timeline
- `ENGINE_ERROR` — validation or origin rejection errors (`INVALID_PAYLOAD`, `ORIGIN_DENIED`)
- `ENGINE_PONG` — response to `ENGINE_PING`

> Always pass `?parentOrigin=https://your-site.com` (comma-separated for multiple domains, or `https://*.your-domain.com`) in production so the engine strictly rejects unauthorized parent origins.
