import Foundation

struct WordSuggestion: Identifiable, Hashable {
    let id = UUID()
    let word: String
    let definition: String?
}

enum WordFinderError: LocalizedError {
    case network

    var errorDescription: String? {
        "Word search is unavailable right now. Check your connection and try again."
    }
}

/// Turns a spoken description into word suggestions using the Datamuse "means like" API.
enum WordFinder {
    private static let stopwords: Set<String> = [
        "a", "an", "the", "of", "to", "in", "on", "at", "for", "with", "and", "or", "but",
        "is", "are", "was", "were", "be", "been", "being", "it", "its", "this", "that", "these",
        "those", "i", "me", "my", "we", "you", "your", "he", "she", "they", "them", "their",
        "what", "which", "who", "there", "here", "so", "as", "by", "from", "up", "about", "into",
        "over", "than", "then", "when", "where", "why", "how", "do", "does", "did", "have", "has",
        "had", "not", "no", "just", "like", "thing", "things", "something", "someone", "one",
        "word", "words", "called", "calls", "kind", "sort", "type", "don", "can", "could",
        "would", "should", "might", "some", "any", "all", "more", "most", "very", "really", "also",
        "get", "got"
    ]

    /// "the stuff bakers add to make bread rise" -> ["stuff", "bakers", "add", "make", "bread", "rise"]
    static func keywords(from text: String) -> [String] {
        text.lowercased()
            .components(separatedBy: CharacterSet.letters.inverted)
            .filter { $0.count > 1 && !stopwords.contains($0) }
    }

    /// Datamuse pattern from the optional hints: starts with "s", 6 letters -> "s?????".
    static func pattern(startsWith: String, length: Int?) -> String? {
        let first = startsWith.lowercased().first(where: { $0.isLetter }).map(String.init) ?? ""
        guard !first.isEmpty || length != nil else { return nil }
        guard let length else { return first + "*" }
        return first + String(repeating: "?", count: max(0, length - first.count))
    }

    static func find(description: String, startsWith: String, length: Int?) async throws -> [WordSuggestion] {
        let words = keywords(from: description)
        guard !words.isEmpty else { return [] }

        var common: [URLQueryItem] = []
        if let pattern = pattern(startsWith: startsWith, length: length) {
            common.append(URLQueryItem(name: "sp", value: pattern))
        }

        // Query 0: the whole meaning, with definitions. Then one query per key word.
        var requests: [[URLQueryItem]] = [
            [URLQueryItem(name: "ml", value: words.joined(separator: " ")),
             URLQueryItem(name: "md", value: "d")] + common
        ]
        requests += words.prefix(5).map { [URLQueryItem(name: "ml", value: $0)] + common }

        var lists = Array(repeating: [DatamuseWord](), count: requests.count)
        try await withThrowingTaskGroup(of: (Int, [DatamuseWord]).self) { group in
            for (index, params) in requests.enumerated() {
                group.addTask { (index, try await query(params)) }
            }
            for try await (index, list) in group {
                lists[index] = list
            }
        }

        // Words near the top of several lists score highest. The full-meaning query counts double.
        let keySet = Set(words)
        var scores: [String: Double] = [:]
        var definitions: [String: String] = [:]
        for (index, list) in lists.enumerated() {
            let weight = index == 0 ? 2.0 : 1.0
            let count = Double(list.count)
            for (rank, item) in list.enumerated() {
                let word = item.word.lowercased()
                guard isSingleWord(word), !keySet.contains(word) else { continue }
                scores[word, default: 0] += weight * (count - Double(rank)) / count
                if index == 0, definitions[word] == nil, let def = item.defs?.first {
                    definitions[word] = def.components(separatedBy: "\t").last ?? def
                }
            }
        }

        return scores
            .sorted { $0.value > $1.value }
            .prefix(12)
            .map { WordSuggestion(word: $0.key, definition: definitions[$0.key]) }
    }

    private static func query(_ params: [URLQueryItem]) async throws -> [DatamuseWord] {
        var components = URLComponents(string: "https://api.datamuse.com/words")!
        components.queryItems = [URLQueryItem(name: "max", value: "40")] + params
        let (data, response) = try await URLSession.shared.data(from: components.url!)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            throw WordFinderError.network
        }
        return try JSONDecoder().decode([DatamuseWord].self, from: data)
    }

    private static func isSingleWord(_ word: String) -> Bool {
        word.count > 1 && word.allSatisfy { $0.isLetter || $0 == "-" || $0 == "'" }
    }
}

private struct DatamuseWord: Decodable {
    let word: String
    let defs: [String]?
}
