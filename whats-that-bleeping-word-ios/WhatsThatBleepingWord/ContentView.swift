import SwiftUI

struct ContentView: View {
    @StateObject private var speech = SpeechInput()

    @State private var description = ""
    @State private var baseText = ""
    @State private var startsWith = ""
    @State private var letterCount = ""
    @State private var suggestions: [WordSuggestion] = []
    @State private var isSearching = false
    @State private var statusText = "Tap the mic and describe the word."
    @State private var errorText: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Your description") {
                    HStack(spacing: 16) {
                        Button(action: toggleListening) {
                            Image(systemName: speech.isListening ? "stop.circle.fill" : "mic.circle.fill")
                                .font(.system(size: 56))
                                .foregroundStyle(speech.isListening ? .red : .green)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(speech.isListening ? "Stop listening" : "Start listening")

                        Text(statusText)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.vertical, 4)

                    TextEditor(text: $description)
                        .frame(minHeight: 120)
                }

                Section("Hints (optional)") {
                    TextField("Starts with a letter", text: $startsWith)
                        .onChange(of: startsWith) { _, value in
                            startsWith = String(value.prefix(1))
                        }
                    TextField("Number of letters", text: $letterCount)
                        .keyboardType(.numberPad)
                }

                Section {
                    Button(action: search) {
                        HStack {
                            Spacer()
                            if isSearching {
                                ProgressView()
                            } else {
                                Text("Find it").fontWeight(.semibold)
                            }
                            Spacer()
                        }
                    }
                    .disabled(isSearching || description.trimmingCharacters(in: .whitespaces).isEmpty)
                }

                if let errorText {
                    Section {
                        Text(errorText).foregroundStyle(.red)
                    }
                }

                if !suggestions.isEmpty {
                    Section("Suggestions") {
                        ForEach(suggestions) { suggestion in
                            VStack(alignment: .leading, spacing: 4) {
                                Text(suggestion.word)
                                    .font(.headline)
                                if let definition = suggestion.definition {
                                    Text(definition)
                                        .font(.subheadline)
                                        .foregroundStyle(.secondary)
                                }
                            }
                            .padding(.vertical, 2)
                        }
                    }
                }
            }
            .navigationTitle("What's that Bleeping Word?")
            .onChange(of: speech.isListening) { _, listening in
                if !listening { statusText = "Tap the mic and describe the word." }
            }
        }
    }

    private func toggleListening() {
        if speech.isListening {
            speech.stop()
            return
        }
        Task {
            guard await speech.requestPermissions() else {
                statusText = "Allow microphone and speech access in Settings."
                return
            }
            baseText = description.trimmingCharacters(in: .whitespacesAndNewlines)
            if !baseText.isEmpty { baseText += " " }
            do {
                try speech.start { partial in
                    description = baseText + partial
                }
                statusText = "Listening… tap again when you're done."
            } catch {
                statusText = "Couldn't start listening. Try again."
            }
        }
    }

    private func search() {
        speech.stop()
        errorText = nil
        isSearching = true
        Task {
            defer { isSearching = false }
            do {
                suggestions = try await WordFinder.find(
                    description: description,
                    startsWith: startsWith,
                    length: Int(letterCount)
                )
                if suggestions.isEmpty {
                    errorText = "Nothing came up. Try describing it differently, or add a hint."
                }
            } catch {
                suggestions = []
                errorText = error.localizedDescription
            }
        }
    }
}

#Preview {
    ContentView()
}
