# admisia.ai

Bilingual administrative review demo built with React, TypeScript, Vite, Zod and the Gradio JS client. Use fictional data only. This portfolio prototype has no authentication, encryption or clinical workflow.

The interface defaults to Spanish. Switch between ES and EN without leaving the current view. The browser remembers the preference locally. Dates, CSV headers and review statuses follow the interface language. Source material and patient data stay in their original language. ES and EN select separate fictional audio, appointment slips, notes and evaluation references. Edited drafts, partial saves and explicit row selections keep their original sources. Reset a pinned example to load it in the current language.

## Run locally

Tested with Node 26 and npm 11.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. No account, microphone, API token or inference service is required. Run `npm test`, `npm run lint` and `npm run build` for the domain tests, lint and TypeScript/production build. Use `npm run preview` to serve the build. To test browser processing even when the optional local AI server is installed, run `npm run build` followed by `npm run preview:web` and open http://127.0.0.1:4398/.

See [Architecture and verification](docs/architecture.md) for the extraction path, storage boundaries, browser test setup and a technical walkthrough.

## Browser capture on static hosting

Serve the build over HTTPS or localhost. No installation, account, API key or paid inference service is required. The examples work without speech weights. In browser mode, opening Audio can start a background download even when using a sample. Select ES or EN before recording. Use fictional data only.

- Audio: record with the microphone or select a file (up to 25 MB, under three minutes). For uploads, select Transcribe. For recordings, select Record dictation immediately or wait for Ready to dictate for a faster first preview. Recording reuses the multilingual Whisper Base Q8 worker even if preparation is still running. AudioWorklet sends provisional speech blocks during recording. Stopping discards provisional results and runs the same model on the complete recording. Review the final transcript and select Extract patients. If live processing fails or is cancelled, the recording remains available for a manual retry. The first request needs internet access and roughly 100 MB for weights, runtime and configuration. Weights are fetched from the pinned onnx-community/whisper-base repository on Hugging Face and cached where supported. No audio is sent to the model host. Allow more time on slower devices.
- Slip: grant camera permission, capture the whole printed slip or upload an image, then select Read slip. Tesseract.js uses local English or Spanish recognition assets. Avoid glare, skew, handwriting and low contrast. Camera and microphone access depend on browser support and permissions.
- Review the recognized text and proposed rows. The browser uses conservative rules for common department names, labelled fields, explicit dates and reasons. Dictate a separate sentence for each appointment, for example “Eva Flores, para Neurología el 11 de junio de 2027 por control.” For photos, use printed labels such as Patient, Date, Department and Reason. One appointment per slip is supported. Unrecognized fields may be missing or wrong. Correct the text and extract again or edit individual rows before saving.
- The Evaluation view separates deterministic examples from measured recognition runs. In one desktop Edge static-build check, both printed slips matched 4/4 fields, English dictation matched 11/11 and Spanish dictation matched 10/11 (one incorrect reason). Both missing dates stayed pending. These are small fixture checks, not a general accuracy estimate.
- Vite prepares same-origin WASM and OCR assets from locked dependencies. The optional local server takes precedence and retains live speech previews. Configured remote adapters take precedence over browser processing and send input to the configured service with an on-screen notice.

### Browser speech performance

Netlify serves the isolation headers in public/_headers so compatible browsers can use up to four WebAssembly threads. Non-isolated pages use one thread. Keep these headers on the application and its worker assets when hosting elsewhere. The local server retains its existing recording and transcription path.

With Audio open and no file selected, automatic preparation waits for page load, font readiness and 1.2 seconds in a visible tab. Where available, it then waits for an idle callback for up to two seconds. If the browser reports offline status, data saver, cellular service or a slow connection (3G or lower), preparation is deferred until speech is requested. Network hints are not available in all browsers.

The browser checks for speech after 1.2 seconds and streams provisional words while decoding. Silent frames alone do not start a preview. Preparation uses synthetic silence to initialize the worker without requesting the microphone. The prepared worker is released after five minutes without recording. Subsequent recording can load it on demand. Only the complete MediaRecorder file is used for final decoding.

A desktop Edge run with a simulated microphone replayed the same Spanish and English fixtures used in the previous test. Times start at the record button except for preparation, which was measured separately. Results vary with CPU, network, browser and cache state.

| Recording | Previous first preview | Earlier manual preparation | First word when prepared | Wait after stopping |
| --- | ---: | ---: | ---: | ---: |
| Spanish | 11.3 s | 8.0 s | 2.4 s | 9.0 s |
| English | 10.0 s | 5.5 s | 2.3 s | 7.0 s |

Final transcripts matched the preceding deployment character for character when given the same WebM files. The English recording still lacked a month and its date stayed pending. Preparation moves startup work before recording. The end-of-recording pass still covers the full file and was slower in this sample.

#### Previous browser baseline

A comparison on one Windows laptop in Edge used the same two synthetic recordings for both builds. A simulated microphone replayed each fixture in real time. The previous build then transcribed the exact WebM files from those sessions. Times include processing and any model loading during the measured interval, excluding manual interaction.

| Recording | First preview after starting | Previous wait after recording | New wait after recording |
| --- | ---: | ---: | ---: |
| Spanish | 11.3 s | 20.3 s | 7.5 s |
| English | 10.0 s | 14.6 s | 5.9 s |

The final text was identical for each pair. The Spanish recording still contained one incorrect reason and the English recording omitted a month. The latter date stayed pending. A separate comparison using the original WAV files also returned identical transcripts. These observations are not guarantees for other inputs, devices or networks.

## Two-minute walkthrough

1. Play the Spanish audio. The WAV was synthesized offline with Windows Helena. The transcript was prepared manually with normalized dates. Compare Marta's correction from May 18 to May 15 with the proposed date. Javier has no known date. Switch to EN to play the English recording synthesized offline with Windows Zira. Alice Smith has a corrected date and James Wilson has no date.
2. Use Tab to reach a pencil, Enter to edit and Escape to cancel. Review the selected rows, then explicitly confirm. A name is required. Other missing fields can remain pending after acknowledgment.
3. In **Registros**, sort both ways, search for Javier and filter by Traumatología and Pendiente. The dashboard and UTF-8 CSV share the same filtered records. Unknown dates sort last. Confirmation means the reviewer saved the row. Completeness is tracked separately.
4. Try the PNG slip and the note. For a custom note in fixture-only mode use one line per person, such as `Eva Sol | | Pediatría | Control`. Columns are name, ISO date, department and reason. Empty cells mean unknown. This parser does not interpret prose.
5. **Evaluación** compares fresh extractions against separate labels in mention order. Each known field gets one strict equality check. Unknown fields score separately when left null. Missing rows lose matches and extra rows increase the denominator. The six fictional cases have 22 known fields and two unknown dates. Fixture scores demonstrate the pipeline only.

Confirmed records persist under `admisia.v1` in localStorage. Each source keeps a separate review draft in sessionStorage for the current tab. Attached files and unprocessed text stay in memory only. Replacing a modified draft requires confirmation. Filters limit confirmation to visible selected rows. Replaying and saving a sample adds new records. Clear site data to reset the demo. Uploaded files are not persisted. Supporting excerpts can be stored with confirmed records.

## Free local inference on Windows x64

Run `npm run ai:setup` once from PowerShell 7 on a new machine. The installer uses curl, verifies SHA-256 digests and keeps about 6.4 GB of CPU assets plus optional NVIDIA archives and extracted libraries in the ignored `.local-ai` directory. Start `npm run dev -- --host 127.0.0.1` or run the preview server after building. Open the loopback URL. Reload after installation. No cloud account, API key or GPU is required.

- Whisper Large V3 Turbo (Q5_0, whisper.cpp) receives mono WAV audio. Qwen3-4B-Instruct-2507 (Q4_K_M, llama.cpp) structures the transcript or pasted text. Local requests use the X-Admisia-Language header (es by default, or en) for live segments, uploaded audio, notes and image prompts. Select the language before recording. The switch is locked until capture or extraction finishes. Ambiguous English dates such as 05/06/2026 stay pending. Prefer ISO or a written month.
- Qwen2.5-VL-3B-Instruct (Q4_K_M with F16 projector) reads the resized slip and returns both text and fields. Check the original because OCR can be wrong.
- The Vite middleware runs one request at a time locally, launches a loopback model server with a random key and deletes temporary WAV files. Local mode uses no remote inference. This is a localhost development tool. Keep it off public interfaces.
- Choose **Audio → Grabar dictado**. Grant microphone permission, stop, listen, then press **Extraer pacientes**. Use recordings under three minutes. Use **Papeleta** or **Nota** for the other inputs. Each source panel also offers **Procesar ejemplo con IA**. Processing may take several minutes on CPU.
- **Evaluación** runs real models on demand and shows elapsed time and scores separately from fixtures. Normalization converts DD/MM/YYYY to ISO and capitalizes the first letter of department and reason. Labels are compared after normalization and before editing. The examples are a smoke test, not a population accuracy estimate.
- Use the source tabs and the reset control to return to the deterministic demo. A static deployment retains all three demos and offers in-browser dictation and printed slip recognition. A configured public Gradio service is used only when the local installation is unavailable, with notice in the input dialog.

### NVIDIA acceleration and progressive dictation

The Windows installer also verifies optional CUDA 11.8 speech binaries and a Vulkan inference runtime when nvidia-smi is present. No system driver changes are needed on the tested RTX 3050 Laptop. The NVIDIA Vulkan manifest is selected only for the child process. Set ADMISIA_CPU_ONLY=1 (without spaces) before starting Vite to force CPU use. Failed GPU requests retry on CPU. One extraction worker is reused for up to 90 seconds of inactivity. Switching models or starting GPU transcription releases it to respect the 4 GB VRAM budget.

A mono 16 kHz AudioWorklet sends provisional previews and commits speech at pauses. The final transcript replaces previews and remains editable. Only the completed text is sent to extraction when the reviewer presses the button. The original recording is retained in memory for playback or full transcription if streaming fails. Background noise, accents and long stretches without pauses may affect results. Use fictional data only.

| Local input | Prior CPU seconds | Accelerated seconds | Exact fields | Unknowns retained |
| --- | ---: | ---: | ---: | ---: |
| 38.74 s WAV | 76.44 | 18.43 | 11/11 | 1/1 |
| Note after audio (worker reused) | 24.90 | 2.57 | 7/7 | 1/1 |
| PNG after switching to vision | 57.56 | 39.01 | 4/4 | 0/0 |

One sequential localhost service run per configuration, excluding human review. GPU setup and diagnostics overlapped parts of the CPU run. These figures illustrate end-to-end improvements including worker reuse and are not isolated hardware benchmarks. The original audit measured 62.82 s on the same WAV.

Open /stream-check.html on the development server and start the local check to replay the WAV in real time through a synthetic MediaStream. One run showed provisional words after 9.81 s, a final transcript 2.55 s after playback and validated rows 9.72 s after playback, with extraction triggered immediately. Physical microphone quality was not measured. The sample set is too small to establish general accuracy.

### Bilingual local evaluation

One sequential run from the Evaluation screen on the Windows laptop with an RTX 3050. Speech used CUDA, text used Vulkan and image processing fell back to the CPU. The model service could reuse a loaded model. Times are rounded to seconds and include loading where needed. Each input was processed before human edits, in the order shown.

| Input | Exact known fields | Unknown dates left pending | Wall time |
| --- | ---: | ---: | ---: |
| English note | 7/7 | 1/1 | 3 s |
| Spanish note | 7/7 | 1/1 | 3 s |
| Spanish dictation | 11/11 | 1/1 | 14 s |
| English dictation | 11/11 | 1/1 | 12 s |
| English slip | 4/4 | N/A | 65 s |
| Spanish slip | 4/4 | N/A | 41 s |

These six fictional inputs measure extracted fields only. They do not measure verbatim speech accuracy or predict performance on other inputs. A separate browser check replayed both WAV files through a synthetic microphone stream to verify interim transcription, final review and extraction. No physical microphone was used.

### Historical CPU results

One sequential browser run on the Windows development laptop, CPU inference, December 27, 2026. Each run started fresh model processes. Timings include preprocessing, inference and validation. No human edits were made.

| Input | Exact known fields | Unknowns left pending | Wall time |
| --- | ---: | ---: | ---: |
| Synthetic Spanish dictation (39 s) | 11/11 | 1/1 | 71 s |
| PNG slip | 4/4 | N/A | 50 s |
| Pasted note | 7/7 | 1/1 | 22 s |

This small sample covers six fictional patients. Two earlier evaluation attempts returned no score. Sequential retries succeeded. The microphone capture UI was inspected, but a physical microphone was not used. Repeat from **Evaluación** to measure a different machine. The local model files and runtime archives are excluded from Git.

## Optional public ZeroGPU adapters

The default example buttons load deterministic fixtures. No working public inference endpoint was verified. The public Whisper candidate returned HTTP 500 for API metadata and no compatible Qwen ZeroGPU pair was verified. The local CPU implementation above was tested independently.

For bilingual remote wrappers that accept a second positional language input (es or en), set VITE_GRADIO_LANGUAGE_INPUT=true. Otherwise the remote service determines language. This optional contract is unverified.

Copy `.env.example` to `.env.local`, supply public Hugging Face Space IDs and named routes, then restart Vite. Verify the deployed model and contract yourself before enabling a Space. The client in `src/features/capture/extraction/gradio.ts` expects these wrapper contracts, each with a single input and the first Gradio output as follows.

| Space variable     | Model                  | Default route | Input → output                                    |
| ------------------ | ---------------------- | ------------- | ------------------------------------------------- |
| VITE_WHISPER_SPACE | Whisper Large V3 Turbo | /transcribe   | audio file → transcript string            |
| VITE_QWEN_SPACE    | Qwen3-4B-Instruct-2507 | /extract      | note or transcript string → JSON array of rows    |
| VITE_VL_SPACE      | Qwen2.5-VL-3B-Instruct | /read_slip    | image file → JSON object containing text and rows |

Audio requires both Whisper and Qwen3. Configured routes enable custom uploads, free-form note extraction and explicit live fixture runs under **Evaluación**. Live scores are session-only. Requests send fictional inputs to the configured public services. The client does not provision infrastructure, select models inside a Space or accept private credentials. For private services, implement a server-side proxy with server-only secrets before connecting them. Never put a token in a VITE variable.

Return JSON values, not Markdown or stringified JSON. Each row has exactly these keys.

```json
{
  "name": "Eva Sol",
  "date": null,
  "department": "Pediatría",
  "reason": "Control",
  "excerpt": "Eva Sol | | Pediatría | Control"
}
```

The wrapper should preserve mention order, apply explicit corrections, copy names and excerpts verbatim, and return null for missing or ambiguous fields. Normalize supported dates to YYYY-MM-DD. Runtime validation checks schema, calendar validity and source evidence. Date checks accept ISO, Spanish numeric dates and Spanish month names with numeric day and year. Other formats remain pending. A source match alone cannot establish that the model associated the correct person and date. The reviewer must check the original. Invalid responses do not replace the current review.
