# What's that Bleeping Word? (iOS)

Native SwiftUI app for iPhone and iPad (iOS 17+). Speak a description, get word suggestions.

## What's here

- `project.yml`: XcodeGen config that generates the Xcode project.
- `WhatsThatBleepingWord/`: the Swift source, app icon, and asset catalog.
  - `ContentView.swift`: the screen (mic button, text, hints, suggestions).
  - `SpeechInput.swift`: live speech-to-text (Apple's Speech framework).
  - `WordFinder.swift`: the word search (Datamuse "means like" API).

## Build it (needs a Mac with Xcode 15 or later)

1. Install XcodeGen: `brew install xcodegen`
2. In this folder, run: `xcodegen generate`
3. Open `WhatsThatBleepingWord.xcodeproj`.
4. In `project.yml`, change `com.example` to your own bundle ID (for example `com.yourname`), then run `xcodegen generate` again. Bundle IDs must be unique on the App Store.
5. In Xcode, select your Team under Signing & Capabilities.
6. Run it on a simulator or your iPhone. Voice input does not work in the simulator's speech engine on every setup, so test on a real device.

## Before you submit to the App Store

- **Apple Developer Program**: $99/year at developer.apple.com.
- **Create the app** in App Store Connect with the same bundle ID.
- **Privacy policy URL**: required. Say that spoken audio is processed by Apple's speech recognition, and that search words are sent to Datamuse (api.datamuse.com). The app itself collects no accounts or personal data.
- **Screenshots**: required for each device size you support.
- **Age rating and App Privacy questionnaire** in App Store Connect.
- **Archive and upload**: in Xcode, choose Product → Archive, then Distribute App → App Store Connect.

## Known gaps

- The app icon is a simple placeholder. Replace `AppIcon.png` with your own 1024×1024 design (no transparency).
- The app has not been compiled yet, because this was written without Xcode available. Expect to fix small compiler errors the first time you build.
- The `com.example` bundle ID is a placeholder.
