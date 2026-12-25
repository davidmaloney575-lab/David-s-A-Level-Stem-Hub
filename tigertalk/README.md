# TigerTalk 3.6.35 — offline Android source

This is the source overlay and build tooling for the signed TigerTalk 3.6.35 offline Android release (versionCode 89). It requires the verified 3.6.24 base APK; it is not a standalone Android Studio project. Signing keys and model weights are excluded.

The 3.6.35 update restores opaque lightweight sprite transitions to prevent the tiger fading in and out.

## Changes

- All ten newer storybooks retain their own five illustrated scenes and recorded narration: 50 pages verified. All 43 existing artwork files (33 older and ten newer atlases) are byte-for-byte unchanged from 3.6.33. Page narration now waits for the visible illustration and cancels stale page requests.
- Android's default lightweight renderer now uses six phase-selected, pre-rendered skeletal return sequences to lower the waving paw into rest. These add about 1.1 MB compressed, with at most three return sheets decoded at once. Version 3.6.35 restores opaque lightweight transitions. Active movement playback and action lengths are approximately 30% faster; quiet breathing remains unchanged.
- Feather the mouth-patch border while speaking during moves. Do not paste a redundant closed-mouth patch over the existing closed smile. In full 3D mode, smooth the narrow recessed upper-muzzle groove and interpolate from the last displayed pose into rest.
- Voice only: conservative context/negation-aware cues, preserved normal phrase pauses, calmer reassurance pacing, brighter celebration pacing, question punctuation, and stable speaker pitch. No new facial emotion matching was added. The existing facial-expression policy is retained.
- Topic invitations such as “Let's talk about cheese” now explicitly ask for a description and allow two useful sentences. No canned cheese response or model replacement was added.

## Validation and limits

Passed release staging for 512 overlay assets against the SHA-256-verified 3.6.24 base; model identity and local resource checks; JavaScript syntax checks; all 50 new image renders and narration-file presence; unchanged artwork comparison; full-3D and Android lightweight motion checks; topic/negation/pause tests; and browser conversation/cancellation regressions.

Conversation regression tests simulate model messages and TTS. They verify prompts, routing, truncation, captions, replay and cancellation, **not the quality of real LFM inference or emotional audio**. No new audio was generated. Phone listening and installation testing remain outstanding. Kokoro's current integration exposes phonemes, speed and a fixed speaker embedding; these changes improve supported pacing and pause controls, not learned emotional voice acting.

## Build in the original signing environment

Supply the verified TigerTalk 3.6.24 APK, Android build tools (`aapt`, `zipalign`, `apksigner`), and the original signing key. Set `TIGERTALK_SOURCE`, `TIGERTALK_TOOLS`, `TIGERTALK_BUILD`, `TIGERTALK_KEYSTORE`, `TIGERTALK_STORE_PASSWORD` and any required alias/key password through the build environment. Do not put passwords into source files.

The model is excluded from this archive. Recover `assets/native/conversation/conversation.gguf` from the verified base APK into `edits/assets/native/conversation/conversation.gguf`, or use `fetch-model.py`. Its exact expected size/hash is in `model-provenance.json`.

Run `python release.py pack`, `python release.py sign`, and `python release.py verify`. The package ID is unchanged and the target versionCode is 89. Signing verifies the existing certificate; a different key will fail. `release.py source` is reserved for the completed signed release.

Tests: `node qa/language_voice.mjs`; set `CHROME_PATH` to a local Chromium executable and run `qa/reply_flow.py --apk <base>`, `qa/books_motion.py --apk <base> --original <3.6.33-source.zip>`, and `qa/android_motion.py --apk <base>`.
