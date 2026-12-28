# Architecture and verification

Admisia turns a fictional administrative note, recording, or appointment slip into a draft. The reviewer can inspect the source, correct fields, confirm selected rows, and export a filtered CSV.

## Code map

| Area | Responsibility |
| --- | --- |
| `src/main.tsx`, `src/app/` | Bootstrapping, navigation, workspace state and shared stylesheet order |
| `src/features/capture/` | Input controls with separate `audio/` and `extraction/` modules |
| `src/features/review` | Draft restoration, source evidence, summary filters, and edit and confirmation dialogs |
| `src/features/records` | Confirmed rows, filtering, sorting and CSV download |
| `src/features/evaluation` | Fixture scoring and live measurements, loaded when the user opens Evaluation |
| `src/domain/` | Admission schemas, date evidence and fixture scoring |
| `src/data/` | Browser storage adapters for drafts and confirmed records |
| `src/shared/i18n/` | Spanish source strings, English dictionary and language preference |
| `src/fixtures/`, `src/tests/` | Fictional examples and tests spanning multiple features |
| `server/inference.ts` | Optional loopback Vite middleware for local Windows inference |

The previous tree contained 48 tracked files in `src`, 16 directly at the root. The current tree contains 54 files and leaves only `main.tsx` at the root. The Node inference module lives outside `src`; only Vite imports it. App composition owns cross-feature state, features use domain rules and adapters, and domain code has no dependency on feature screens. Evaluation intentionally calls the capture adapters to measure the same extraction path.

Spanish UI strings are translation keys. `shared/i18n/english.json` supplies English text through the language provider. Source text and patient-entered values stay in their original language.

Capture returns source text and candidate rows. Review holds edited values alongside the original rows. Confirming a selection validates the records again, writes them to browser storage, then removes only the saved rows from the draft. The existing session and record storage keys are shared across releases. Draft JSON lives in session storage, confirmed records live in local storage, and the original file stays in memory. Users sharing a browser profile share that profile's confirmed records. The demo accepts fictional data only.

## Extraction and cancellation

- **Static mode.** Conversational notes and notes with four pipe-delimited fields use local rules. OCR reads bundled language data. Browser speech runs in a worker and downloads pinned Whisper weights on first use. Both engines finish by passing recognized text through browser extraction rules. The identity-document preview keeps the document number in memory and separates document dates from appointment dates.
- **Local Windows mode.** A loopback endpoint streams status and a structured response. The client reads split NDJSON frames, validates the result and releases the reader. Audio is decoded to mono PCM before it is sent to localhost.
- **Optional public Spaces.** An explicitly configured audio flow can first send a recording for transcription, then send the transcript to the extraction Space. Cancelling stops the client from starting the next request and closes the connection. A remote request already accepted by a Space can continue on that service. Endpoint availability and quotas depend on each Space.

The schema checks the shape of the result. Date evidence checks reduce unsupported guesses. Neither can prove that the correct date belongs to the correct patient, so the review keeps the original text visible. Spreadsheet escaping happens in the CSV exporter so it does not rewrite records.

## Tests

Run `npm test` for domain and adapter tests. The adapter tests use simulated Gradio and OCR clients and a local in-memory NDJSON response. Run `npm run build` for the TypeScript and bundle checks.

The browser smoke test uses Playwright with Firefox in an isolated profile. Run `npm run build` and `npm run preview:web`, then run `npm run test:e2e` in another terminal. Use an existing Playwright installation with Firefox available. When Playwright is installed outside the project, point `ADMISIA_PLAYWRIGHT_PATH` to the installed Playwright package directory. The test only allows requests to the local preview. It exercises keyboard focus, note extraction, editing, confirmation, persistence, CSV export and the evaluation route at desktop and mobile widths, plus OCR on the bundled fictional slip.

Run `npm audit` separately. The audit of the Transformers 3.8.1 dependency tree reported high-severity entries for Transformers, Sharp and tar. The proposed Transformers update crosses a major version. Verify worker and WASM loading, pinned Whisper weights, live dictation and CPU fallback before accepting that migration. The offline browser test covers the review workflow and OCR. It does not measure speech accuracy or verify a public Space.

## Interview walkthrough

1. Trace a note from `Capture` to the domain validator, then explain what is stored before and after the reviewer confirms it.
2. Contrast browser OCR, Whisper in a worker and the optional loopback service. Explain why a weight download does not send the recording to the model host.
3. Walk through the cancellation test that delays a remote transcript. Explain the difference between stopping a client workflow and interrupting work already accepted by a server.
4. Describe one genuine failure mode, such as a date mentioned correctly in the source but attached to the wrong patient. Explain why schema validation, evidence checks and human review solve different parts of that problem.
5. Interpret the fixture scores as regression signals over known examples. Explain what data and evaluation design would be needed before drawing conclusions about accuracy on unfamiliar documents.
