// Daily challenge: one small (~10 minute) task per day, the same for everyone.
// The day picks the challenge (see challengeForDay), so it changes at local midnight.
// Every challenge has a starter per platform and demo-mode rules (index-aligned with checks)
// that run through runRules() from ./code-check when there is no AI key.

import type { Platform } from "./profile";
import type { CheckRules } from "./code-check";

export type DailyChallenge = {
  id: string;
  title: string;
  minutes: number;
  topic: string;
  task: string;
  checks: string[];
  hint: string;
  starter: Record<Platform, string>;
  rules: CheckRules[];
};

// Tag for code snippets (same as in curriculum.ts): keeps backslashes as written (Swift "\(x)", regex "\d"),
// lets us write \` and \${ for real backticks and ${ in TypeScript, Kotlin and Dart,
// and removes the shared indent.
function code(strings: TemplateStringsArray): string {
  const text = strings.raw
    .join("")
    .replace(/\\`/g, "`")
    .replace(/\\\$\{/g, "${")
    .replace(/^\n/, "")
    .replace(/\s+$/, "");
  const lines = text.split("\n");
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(cut)).join("\n");
}

/* ---------- small helpers for rules (they get code with comments removed) ---------- */

/** Number of matches of `re` in `text`. */
function count(text: string, re: RegExp): number {
  const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
  return (text.match(new RegExp(re.source, flags)) ?? []).length;
}

/** Text from the first match of `start` to the end (or "" when there is no match). */
function after(text: string, start: RegExp): string {
  const i = text.search(start);
  return i < 0 ? "" : text.slice(i);
}

/** True when every pattern matches, in this order. */
function inOrder(text: string, ...res: RegExp[]): boolean {
  let last = -1;
  for (const re of res) {
    const i = text.search(re);
    if (i < 0 || i < last) return false;
    last = i;
  }
  return true;
}

/** Contents of every "..." and '...' string literal. */
function literals(text: string): string[] {
  return [...text.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1] ?? m[2] ?? "");
}

/** First string literal with a space in it (a real sentence) after the first match of `re`. */
function messageAfter(text: string, re: RegExp): string | null {
  return literals(after(text, re)).find((s) => /\s/.test(s.trim())) ?? null;
}

/**
 * A top-level function from its definition (Swift func, Kotlin fun, TS function, Dart "Type name(")
 * up to the first "}" at the start of a line. "" when it is missing.
 */
function fnBody(text: string, name: string): string {
  const def = new RegExp(
    `(?:\\bfunc|\\bfun|\\bfunction|\\b(?:bool|int|double|String|Duration|Engine|void|Future<[\\w<>?]+>))\\s+${name}\\s*[(<]`,
  );
  const rest = after(text, def);
  const j = rest.search(/\n\}/);
  return j < 0 ? rest : rest.slice(0, j);
}

/* ===================================================================== */
/* 1 · Fix the frozen chat screen                                        */
/* ===================================================================== */

const frozenChat: DailyChallenge = {
  id: "frozen-chat",
  title: "Fix the frozen chat screen",
  minutes: 10,
  topic: "Streaming",
  task: "This chat waits for the whole AI reply before it shows anything, so the screen looks frozen. Use the streaming function instead and add each piece to the reply as it arrives. Also turn the Send button off while a reply is coming.",
  checks: [
    "The screen uses the streaming function, not the wait-for-everything one",
    "Each new piece is added to the reply as it arrives",
    "The Send button is turned off while the reply is coming",
  ],
  hint: "Clear the reply first, then loop over the stream and add each piece to the end of the reply (reply += piece). Nothing else has to wait.",
  starter: {
    ios: code`
      import SwiftUI

      // Already written for you:
      //   fullReply(to:) async throws -> String                   waits for ALL of the reply
      //   replyStream(to:) -> AsyncThrowingStream<String, Error>  gives each piece as it comes

      struct ChatView: View {
          @State private var input = ""
          @State private var reply = ""
          @State private var isLoading = false

          var body: some View {
              VStack(alignment: .leading, spacing: 12) {
                  Text(reply)
                  TextField("Ask something", text: $input)
                  // TODO: turn the button off while a reply is coming
                  Button("Send") { Task { await send() } }
              }
              .padding()
          }

          func send() async {
              isLoading = true
              reply = ""
              // TODO: use replyStream(to:) and add each piece to reply
              reply = (try? await fullReply(to: input)) ?? "Sorry, something went wrong."
              isLoading = false
          }
      }
    `,
    android: code`
      // Already written for you:
      //   suspend fun fullReply(prompt: String): String   waits for ALL of the reply
      //   fun replyStream(prompt: String): Flow<String>   gives each piece as it comes

      class ChatViewModel : ViewModel() {
          var reply by mutableStateOf("")
              private set
          var isLoading by mutableStateOf(false)
              private set

          fun send(prompt: String) {
              viewModelScope.launch {
                  isLoading = true
                  reply = ""
                  // TODO: collect replyStream(prompt) and add each piece to reply
                  reply = fullReply(prompt)
                  isLoading = false
              }
          }
      }

      @Composable
      fun ChatScreen(vm: ChatViewModel = viewModel()) {
          var input by remember { mutableStateOf("") }
          Column(Modifier.padding(16.dp)) {
              Text(vm.reply)
              OutlinedTextField(value = input, onValueChange = { input = it })
              // TODO: turn the button off while a reply is coming
              Button(onClick = { vm.send(input) }) { Text("Send") }
          }
      }
    `,
    flutter: code`
      // Already written for you:
      //   Future<String> fullReply(String prompt)    waits for ALL of the reply
      //   Stream<String> replyStream(String prompt)  gives each piece as it comes

      class _ChatScreenState extends State<ChatScreen> {
        final _input = TextEditingController();
        String _reply = '';
        bool _loading = false;

        Future<void> _send() async {
          setState(() {
            _loading = true;
            _reply = '';
          });
          // TODO: await for each piece of replyStream(...) and add it to _reply
          final text = await fullReply(_input.text);
          setState(() {
            _reply = text;
            _loading = false;
          });
        }

        @override
        Widget build(BuildContext context) {
          return Column(children: [
            Text(_reply),
            TextField(controller: _input),
            // TODO: turn the button off while a reply is coming
            FilledButton(onPressed: _send, child: const Text('Send')),
          ]);
        }
      }
    `,
    rn: code`
      import { useState } from 'react';
      import { Button, Text, TextInput, View } from 'react-native';

      // Already written for you:
      //   fullReply(prompt): Promise<string>                      waits for ALL of the reply
      //   streamReply(prompt, onPiece: (piece) => void): Promise  calls onPiece for each piece

      export function ChatScreen() {
        const [input, setInput] = useState('');
        const [reply, setReply] = useState('');
        const [loading, setLoading] = useState(false);

        async function send() {
          setLoading(true);
          setReply('');
          // TODO: use streamReply and add each piece to the reply
          const text = await fullReply(input);
          setReply(text);
          setLoading(false);
        }

        return (
          <View style={{ padding: 16, gap: 12 }}>
            <Text>{reply}</Text>
            <TextInput value={input} onChangeText={setInput} placeholder="Ask something" />
            {/* TODO: turn the button off while a reply is coming */}
            <Button title="Send" onPress={send} />
          </View>
        );
      }
    `,
  },
  rules: [
    // The screen uses the streaming function
    {
      ios: {
        all: [/replyStream\s*\(/],
        none: [/fullReply\s*\(/],
        pass: "The reply now comes from replyStream, piece by piece.",
        fail: "Replace fullReply(to:) with a for try await loop over replyStream(to:).",
      },
      android: {
        all: [/replyStream\s*\([^)]*\)[\s\S]{0,80}?\.collect/],
        none: [/fullReply\s*\(/],
        pass: "The reply now comes from replyStream, piece by piece.",
        fail: "Replace fullReply(prompt) with replyStream(prompt).collect { … }.",
      },
      flutter: {
        all: [/replyStream\s*\(/],
        none: [/fullReply\s*\(/],
        pass: "The reply now comes from replyStream, piece by piece.",
        fail: "Replace fullReply(...) with an await for loop over replyStream(...).",
      },
      rn: {
        all: [/streamReply\s*\(/],
        none: [/fullReply\s*\(/],
        pass: "The reply now comes from streamReply, piece by piece.",
        fail: "Replace fullReply(input) with streamReply(input, (piece) => …).",
      },
    },
    // Each new piece is added to the reply
    {
      ios: {
        any: [/\breply\s*\+=/, /\breply\s*=\s*reply\s*\+/],
        pass: "Each piece is added to the end of reply.",
        fail: "Inside the loop, add each piece to the end of reply instead of replacing it.",
      },
      android: {
        any: [/\breply\s*\+=/, /\breply\s*=\s*reply\s*\+/],
        pass: "Each piece is added to the end of reply.",
        fail: "Inside collect { }, add each piece to the end of reply instead of replacing it.",
      },
      flutter: {
        any: [/_reply\s*\+=/, /_reply\s*=\s*_reply\s*\+/],
        pass: "Each piece is added to the end of _reply inside setState.",
        fail: "For each piece, call setState and add the piece to the end of _reply.",
      },
      rn: {
        any: [/setReply\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\1\s*\+/],
        pass: "Each piece is added to the end of the reply.",
        fail: "For each piece, use the setReply((old) => …) form so you add to the reply, not replace it.",
      },
    },
    // Send is off while the reply is coming
    {
      ios: {
        all: [/\.disabled\(\s*isLoading\b/],
        pass: "Send is disabled while isLoading is true.",
        fail: "Add a .disabled(...) modifier on the Send button that uses isLoading.",
      },
      android: {
        any: [/enabled\s*=\s*!\s*(?:vm\.)?isLoading\b/, /enabled\s*=\s*(?:vm\.)?isLoading\.not\(\)/, /enabled\s*=\s*(?:vm\.)?isLoading\s*==\s*false/],
        pass: "Send is only enabled when nothing is loading.",
        fail: "Give the Button an enabled = … value that is false while vm.isLoading is true.",
      },
      flutter: {
        any: [/onPressed\s*:\s*_loading\s*\?\s*null/, /onPressed\s*:\s*!\s*_loading\s*\?[^:]+:\s*null/],
        pass: "onPressed is null (button off) while _loading is true.",
        fail: "A Flutter button is off when onPressed is null. Use _loading to choose null or _send.",
      },
      rn: {
        all: [/disabled\s*=\s*\{\s*loading\b/],
        pass: "Send has disabled={loading}.",
        fail: "Give the Button a disabled prop that uses loading.",
      },
    },
  ],
};

/* ===================================================================== */
/* 2 · Don't send empty messages                                         */
/* ===================================================================== */

const blankMessage: DailyChallenge = {
  id: "blank-message",
  title: "Stop empty messages",
  minutes: 10,
  topic: "State",
  task: "Right now you can tap Send with an empty box (or only spaces), and the app sends a useless request to the AI. Turn the Send button off when the text is blank, and clear the box after sending.",
  checks: [
    "Send is off when the text is empty or only spaces",
    "The text box is cleared after sending",
  ],
  hint: "Trim the text first (remove spaces at the start and end). If what is left is empty, the button should be off.",
  starter: {
    ios: code`
      import SwiftUI

      struct Composer: View {
          @State private var text = ""
          var onSend: (String) -> Void

          var body: some View {
              HStack {
                  TextField("Message", text: $text)
                      .textFieldStyle(.roundedBorder)
                  Button("Send") {
                      onSend(text)
                      // TODO: clear the box after sending
                  }
                  // TODO: disable when text is empty or only spaces
              }
              .padding()
          }
      }
    `,
    android: code`
      @Composable
      fun Composer(onSend: (String) -> Unit) {
          var text by remember { mutableStateOf("") }
          Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              OutlinedTextField(
                  value = text,
                  onValueChange = { text = it },
                  modifier = Modifier.weight(1f),
              )
              Button(
                  onClick = {
                      onSend(text)
                      // TODO: clear the box after sending
                  },
                  // TODO: enabled only when text is not blank
              ) { Text("Send") }
          }
      }
    `,
    flutter: code`
      class _ComposerState extends State<Composer> {
        final _controller = TextEditingController();

        @override
        Widget build(BuildContext context) {
          return Row(children: [
            Expanded(
              child: TextField(
                controller: _controller,
                // TODO: rebuild when the text changes, so the button can update
              ),
            ),
            // TODO: turn the button off when the text is empty or only spaces
            FilledButton(
              onPressed: () {
                widget.onSend(_controller.text);
                // TODO: clear the box after sending
              },
              child: const Text('Send'),
            ),
          ]);
        }
      }
    `,
    rn: code`
      import { useState } from 'react';
      import { Button, TextInput, View } from 'react-native';

      export function Composer({ onSend }: { onSend: (text: string) => void }) {
        const [text, setText] = useState('');

        return (
          <View style={{ flexDirection: 'row', gap: 8, padding: 16 }}>
            <TextInput style={{ flex: 1 }} value={text} onChangeText={setText} placeholder="Message" />
            {/* TODO: disable when text is empty or only spaces */}
            <Button
              title="Send"
              onPress={() => {
                onSend(text);
                // TODO: clear the box after sending
              }}
            />
          </View>
        );
      }
    `,
  },
  rules: [
    // Send is off when blank
    {
      ios: {
        all: [/\.disabled\([^\n]*trimmingCharacters[^\n]*isEmpty/],
        pass: "Send is disabled when the trimmed text is empty.",
        fail: "Add .disabled(...) that trims the text (trimmingCharacters) and checks isEmpty.",
      },
      android: {
        any: [/enabled\s*=\s*[^,\n]*isNotBlank\(\)/, /enabled\s*=\s*!\s*[^,\n]*isBlank\(\)/, /enabled\s*=\s*[^,\n]*trim\(\)\s*\.isNotEmpty\(\)/],
        pass: "Send is only enabled when the text is not blank.",
        fail: "Give the Button an enabled = … value that is false when text is blank (isBlank / isNotBlank).",
      },
      flutter: {
        all: [/trim\(\)\s*\.is(?:Not)?Empty/, /onPressed\s*:[^\n]*(?:\?\s*null|null\s*:)/],
        pass: "onPressed is null (button off) when the trimmed text is empty.",
        fail: "Set onPressed to null when _controller.text.trim() is empty, and rebuild with onChanged.",
      },
      rn: {
        all: [/disabled\s*=\s*\{[^}]*trim\(\)/],
        pass: "Send is disabled when the trimmed text is empty.",
        fail: "Add a disabled prop that trims the text and checks if anything is left.",
      },
    },
    // The box is cleared
    {
      ios: {
        test: (c) => count(c, /(?<!var\s+)\btext\s*=\s*""/) >= 1,
        pass: "text is set back to an empty string after sending.",
        fail: "After onSend(...), set text back to an empty string.",
      },
      android: {
        all: [/\btext\s*=\s*""/],
        pass: "text is set back to an empty string after sending.",
        fail: "After onSend(...), set text back to an empty string.",
      },
      flutter: {
        any: [/_controller\.clear\(\)/, /_controller\.text\s*=\s*(?:''|"")/],
        pass: "The controller is cleared after sending.",
        fail: "After widget.onSend(...), clear the controller.",
      },
      rn: {
        all: [/setText\(\s*(?:''|"")\s*\)/],
        pass: "The text is set back to empty after sending.",
        fail: "After onSend(...), set the text back to an empty string.",
      },
    },
  ],
};

/* ===================================================================== */
/* 3 · Take the API key out of the app                                   */
/* ===================================================================== */

const KEY_LEFT: RegExp[] = [
  /\bsk-[\w-]{8,}/,
  /api[_-]?key/i,
  /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/i,
];

const noKeyInApp: DailyChallenge = {
  id: "no-key-in-app",
  title: "Take the API key out of the app",
  minutes: 10,
  topic: "Privacy",
  task: "This code calls the AI company directly with a secret key written inside the app. Anyone can pull that key out of your app and use it. Delete the key and call your own server at https://api.yourapp.com/chat instead, sending only the user's message.",
  checks: [
    "No API key or AI company address is left in the app",
    "The app sends the message to your own server's /chat address",
  ],
  hint: "The secret key lives only on your server. The app talks to your server; your server talks to the AI company.",
  starter: {
    ios: code`
      import Foundation

      let apiKey = "sk-test-1234567890abcdef" // TODO: remove. Never ship a key in an app.

      func askAI(_ message: String) async throws -> String {
          // TODO: call your own server instead: https://api.yourapp.com/chat
          var request = URLRequest(url: URL(string: "https://api.openai.com/v1/chat/completions")!)
          request.httpMethod = "POST"
          request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
          request.setValue("application/json", forHTTPHeaderField: "Content-Type")
          request.httpBody = try JSONEncoder().encode(["message": message])
          let (data, _) = try await URLSession.shared.data(for: request)
          return String(decoding: data, as: UTF8.self)
      }
    `,
    android: code`
      const val API_KEY = "sk-test-1234567890abcdef" // TODO: remove. Never ship a key in an app.

      private val client = OkHttpClient()

      suspend fun askAI(message: String): String = withContext(Dispatchers.IO) {
          // TODO: call your own server instead: https://api.yourapp.com/chat
          val body = JSONObject().put("message", message).toString()
              .toRequestBody("application/json".toMediaType())
          val request = Request.Builder()
              .url("https://api.openai.com/v1/chat/completions")
              .header("Authorization", "Bearer $API_KEY")
              .post(body)
              .build()
          client.newCall(request).execute().use { it.body!!.string() }
      }
    `,
    flutter: code`
      import 'dart:convert';
      import 'package:http/http.dart' as http;

      const apiKey = 'sk-test-1234567890abcdef'; // TODO: remove. Never ship a key in an app.

      Future<String> askAI(String message) async {
        // TODO: call your own server instead: https://api.yourapp.com/chat
        final res = await http.post(
          Uri.parse('https://api.openai.com/v1/chat/completions'),
          headers: {
            'Authorization': 'Bearer $apiKey',
            'Content-Type': 'application/json',
          },
          body: jsonEncode({'message': message}),
        );
        return res.body;
      }
    `,
    rn: code`
      const API_KEY = 'sk-test-1234567890abcdef'; // TODO: remove. Never ship a key in an app.

      export async function askAI(message: string): Promise<string> {
        // TODO: call your own server instead: https://api.yourapp.com/chat
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: \`Bearer \${API_KEY}\`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message }),
        });
        return res.text();
      }
    `,
  },
  rules: [
    {
      all: {
        none: KEY_LEFT,
        pass: "No key and no AI company address are left in the app code.",
        fail: "There is still a key (or the AI company's address) in the app. Remove it completely.",
      },
    },
    {
      all: {
        all: [/\/chat["'`]/],
        pass: "The request goes to your own server's /chat address.",
        fail: "Point the request at your own server's /chat address.",
      },
    },
  ],
};

/* ===================================================================== */
/* 4 · An empty list that says something                                 */
/* ===================================================================== */

const emptyState: DailyChallenge = {
  id: "empty-state",
  title: "Give the empty chat list a friendly message",
  minutes: 10,
  topic: "Lists",
  task: "When there are no saved chats, the screen is just blank and people think the app is broken. When the list is empty, show \"No chats yet\" and a \"Start a chat\" button that calls onNewChat.",
  checks: [
    "An empty list shows \"No chats yet\"",
    "The empty screen has a \"Start a chat\" button that calls onNewChat",
  ],
  hint: "Check if the list is empty first. If it is, show the message and button; if not, show the list as before.",
  starter: {
    ios: code`
      import SwiftUI

      struct Chat: Identifiable {
          let id: UUID
          let title: String
      }

      struct ChatListView: View {
          let chats: [Chat]
          var onNewChat: () -> Void

          var body: some View {
              // TODO: if chats is empty, show "No chats yet" and a "Start a chat" button
              List(chats) { chat in
                  Text(chat.title)
              }
          }
      }
    `,
    android: code`
      data class Chat(val id: String, val title: String)

      @Composable
      fun ChatListScreen(chats: List<Chat>, onNewChat: () -> Unit) {
          // TODO: if chats is empty, show "No chats yet" and a "Start a chat" button
          LazyColumn {
              items(chats, key = { it.id }) { chat ->
                  Text(chat.title, Modifier.padding(16.dp))
              }
          }
      }
    `,
    flutter: code`
      class ChatListScreen extends StatelessWidget {
        const ChatListScreen({super.key, required this.chats, required this.onNewChat});
        final List<Chat> chats;
        final VoidCallback onNewChat;

        @override
        Widget build(BuildContext context) {
          // TODO: if chats is empty, show 'No chats yet' and a 'Start a chat' button
          return ListView.builder(
            itemCount: chats.length,
            itemBuilder: (context, i) => ListTile(title: Text(chats[i].title)),
          );
        }
      }
    `,
    rn: code`
      import { Button, FlatList, Text, View } from 'react-native';

      type Chat = { id: string; title: string };

      export function ChatList({ chats, onNewChat }: { chats: Chat[]; onNewChat: () => void }) {
        // TODO: when chats is empty, show "No chats yet" and a "Start a chat" button
        //       (tip: FlatList has a ListEmptyComponent prop)
        return (
          <FlatList
            data={chats}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => <Text style={{ padding: 16 }}>{item.title}</Text>}
          />
        );
      }
    `,
  },
  rules: [
    {
      all: {
        all: [/isEmpty|\.length\s*===?\s*0|!\s*chats\.length|ListEmptyComponent/, /No chats yet/],
        pass: "When the list is empty, \"No chats yet\" shows.",
        fail: "Check if chats is empty, and in that case show the text \"No chats yet\".",
      },
    },
    {
      all: {
        all: [/Start a chat/],
        any: [
          /(?:onPressed|onPress|onClick|action)\s*[:=]\s*\{?\s*(?:\(\)\s*=>\s*)?onNewChat\b/,
          /onNewChat\s*\(\s*\)/,
        ],
        pass: "A \"Start a chat\" button calls onNewChat.",
        fail: "Add a \"Start a chat\" button, and make tapping it call onNewChat.",
      },
    },
  ],
};

/* ===================================================================== */
/* 5 · Friendly error messages                                           */
/* ===================================================================== */

const TECH_WORDS = /\b\d{3}\b|error\s*\d|exception|status|internal|server error|https?\b|json|\bnull\b|\bnil\b|stack|\\\(|\$\{?\w/i;

function errorSentences(c: string): string[] {
  return literals(fnBody(c, "messageFor")).filter((s) => /\s/.test(s.trim()));
}

const friendlyErrors: DailyChallenge = {
  id: "friendly-errors",
  title: "Turn scary errors into kind words",
  minutes: 10,
  topic: "Errors",
  task: "When the server fails, the app shows raw text like \"Error 500: Internal Server Error\". Change messageFor so people see a short, kind sentence instead, with a special \"please wait\" message when they send too many requests (status 429).",
  checks: [
    "No status numbers or tech words in what the user sees",
    "429 (too many requests) gets its own \"please wait a moment\" message",
    "Every other failure gets a calm \"try again\" message",
  ],
  hint: "Use a switch / when on the status: one sentence for 429, one sentence for everything else. Write it like you are talking to a friend.",
  starter: {
    ios: code`
      import SwiftUI

      func messageFor(status: Int) -> String {
          // TODO: return a short, kind sentence the user can understand
          return "Error \(status): Internal Server Error"
      }

      struct ErrorBanner: View {
          let status: Int
          var body: some View {
              Text(messageFor(status: status))
                  .foregroundStyle(.red)
                  .padding()
          }
      }
    `,
    android: code`
      fun messageFor(status: Int): String {
          // TODO: return a short, kind sentence the user can understand
          return "Error $status: Internal Server Error"
      }

      @Composable
      fun ErrorBanner(status: Int) {
          Text(
              messageFor(status),
              color = MaterialTheme.colorScheme.error,
              modifier = Modifier.padding(16.dp),
          )
      }
    `,
    flutter: code`
      String messageFor(int status) {
        // TODO: return a short, kind sentence the user can understand
        return 'Error $status: Internal Server Error';
      }

      class ErrorBanner extends StatelessWidget {
        const ErrorBanner({super.key, required this.status});
        final int status;

        @override
        Widget build(BuildContext context) {
          return Padding(
            padding: const EdgeInsets.all(16),
            child: Text(messageFor(status), style: TextStyle(color: Theme.of(context).colorScheme.error)),
          );
        }
      }
    `,
    rn: code`
      import { Text } from 'react-native';

      export function messageFor(status: number): string {
        // TODO: return a short, kind sentence the user can understand
        return \`Error \${status}: Internal Server Error\`;
      }

      export function ErrorBanner({ status }: { status: number }) {
        return <Text style={{ color: 'crimson', padding: 16 }}>{messageFor(status)}</Text>;
      }
    `,
  },
  rules: [
    {
      all: {
        test: (c) => {
          const body = fnBody(c, "messageFor");
          const msgs = errorSentences(c);
          return msgs.length >= 2 && msgs.every((m) => m.length <= 120 && !TECH_WORDS.test(m)) && !/`/.test(body);
        },
        pass: "The messages are plain sentences with no codes or tech words.",
        fail: "Write at least two plain sentences, with no numbers like 500 and no words like \"error\" or \"status\".",
      },
    },
    {
      all: {
        test: (c) => {
          const m = messageAfter(fnBody(c, "messageFor"), /\b429\b/);
          return !!m && /wait|moment|slow|minute|later|too many|a bit/i.test(m);
        },
        pass: "Status 429 gets its own \"please wait\" message.",
        fail: "Handle 429 on its own and ask the user to wait a moment.",
      },
    },
    {
      all: {
        test: (c) => {
          const m429 = messageAfter(fnBody(c, "messageFor"), /\b429\b/);
          return errorSentences(c).some((m) => m !== m429 && /again/i.test(m));
        },
        pass: "Other failures get a calm \"try again\" message.",
        fail: "For every other status, return a calm sentence that invites the user to try again.",
      },
    },
  ],
};

/* ===================================================================== */
/* 6 · An icon button everyone can use                                   */
/* ===================================================================== */

const sendButtonA11y: DailyChallenge = {
  id: "send-button-a11y",
  title: "Make the Send icon button accessible",
  minutes: 10,
  topic: "Accessibility",
  task: "The Send button is only a small paper-plane icon. Screen readers just say \"button\", and it is hard to tap. Give it the spoken label \"Send message\" and make the tap area at least 44 × 44 points (48 × 48 dp on Android and Flutter).",
  checks: [
    "The icon button has the label \"Send message\"",
    "The tap area is at least 44 pt (48 dp)",
  ],
  hint: "The icon can stay small. Only the area you can tap needs to be bigger, so use a minimum size around the icon.",
  starter: {
    ios: code`
      import SwiftUI

      struct Composer: View {
          @Binding var text: String
          var onSend: () -> Void

          var body: some View {
              HStack {
                  TextField("Message", text: $text)
                  Button(action: onSend) {
                      Image(systemName: "paperplane.fill")
                          .frame(width: 20, height: 20)
                  }
                  // TODO: add a spoken label: "Send message"
                  // TODO: make the tap area at least 44 x 44 points
              }
              .padding(8)
          }
      }
    `,
    android: code`
      @Composable
      fun Composer(text: String, onTextChange: (String) -> Unit, onSend: () -> Unit) {
          Row(verticalAlignment = Alignment.CenterVertically) {
              OutlinedTextField(
                  value = text,
                  onValueChange = onTextChange,
                  modifier = Modifier.weight(1f),
              )
              // TODO: give the icon a contentDescription: "Send message"
              // TODO: make the tap area at least 48.dp (IconButton does this for you)
              Icon(
                  Icons.AutoMirrored.Filled.Send,
                  contentDescription = null,
                  modifier = Modifier.size(20.dp).clickable { onSend() },
              )
          }
      }
    `,
    flutter: code`
      class Composer extends StatelessWidget {
        const Composer({super.key, required this.controller, required this.onSend});
        final TextEditingController controller;
        final VoidCallback onSend;

        @override
        Widget build(BuildContext context) {
          return Row(children: [
            Expanded(child: TextField(controller: controller)),
            // TODO: add a label for screen readers: 'Send message'
            // TODO: make the tap area at least 48 x 48 (IconButton does this for you)
            GestureDetector(
              onTap: onSend,
              child: const Icon(Icons.send, size: 20),
            ),
          ]);
        }
      }
    `,
    rn: code`
      import { Pressable, TextInput, View } from 'react-native';
      import { Ionicons } from '@expo/vector-icons';

      type Props = { text: string; onChangeText: (t: string) => void; onSend: () => void };

      export function Composer({ text, onChangeText, onSend }: Props) {
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 8 }}>
            <TextInput style={{ flex: 1 }} value={text} onChangeText={onChangeText} placeholder="Message" />
            {/* TODO: add accessibilityLabel "Send message" and accessibilityRole "button" */}
            {/* TODO: make the tap area at least 44 x 44 */}
            <Pressable onPress={onSend}>
              <Ionicons name="send" size={20} />
            </Pressable>
          </View>
        );
      }
    `,
  },
  rules: [
    {
      ios: {
        any: [/accessibilityLabel\(\s*"Send message"\s*\)/, /Label\(\s*"Send message"/],
        pass: "VoiceOver will read \"Send message\".",
        fail: "Add .accessibilityLabel(...) with the words \"Send message\" to the button.",
      },
      android: {
        all: [/contentDescription\s*=\s*"Send message"/],
        pass: "TalkBack will read \"Send message\".",
        fail: "Set the icon's contentDescription to \"Send message\" (not null).",
      },
      flutter: {
        any: [/(?:tooltip|semanticLabel|label)\s*:\s*['"]Send message['"]/],
        pass: "Screen readers will read \"Send message\".",
        fail: "Add a tooltip (on IconButton) or a Semantics label with \"Send message\".",
      },
      rn: {
        any: [/accessibilityLabel\s*=\s*\{?\s*["']Send message["']/, /aria-label\s*=\s*\{?\s*["']Send message["']/],
        pass: "Screen readers will read \"Send message\".",
        fail: "Add an accessibilityLabel prop with \"Send message\" to the Pressable.",
      },
    },
    {
      ios: {
        test: (c) =>
          [...c.matchAll(/\.frame\(([^)]*)\)/g)].some((m) => {
            const w = m[1].match(/\b(?:minWidth|width)\s*:\s*(\d+)/);
            const h = m[1].match(/\b(?:minHeight|height)\s*:\s*(\d+)/);
            return !!w && !!h && +w[1] >= 44 && +h[1] >= 44;
          }),
        pass: "The button has a frame of at least 44 × 44 points.",
        fail: "Give the button (or the icon inside it) a frame with width and height of at least 44.",
      },
      android: {
        any: [
          /\bIconButton\s*\(/,
          /minimumInteractiveComponentSize\s*\(/,
          /\b(?:size|requiredSize|defaultMinSize|sizeIn)\s*\([^)]*?\b(?:4[89]|[5-9]\d|\d{3})\.dp/,
        ],
        pass: "The tap area is at least 48 dp.",
        fail: "Wrap the icon in an IconButton, or give the tap area a size of at least 48.dp.",
      },
      flutter: {
        any: [/\bIconButton\s*\(/, /\b(?:width|height|minWidth|minHeight|dimension)\s*:\s*(?:4[89]|[5-9]\d|\d{3})\b/],
        pass: "The tap area is at least 48 × 48.",
        fail: "Use an IconButton, or wrap the icon in a box of at least 48 × 48.",
      },
      rn: {
        any: [/\b(?:minWidth|minHeight|width|height)\s*:\s*(?:4[4-9]|[5-9]\d|\d{3})\b/, /hitSlop\s*=/],
        pass: "The tap area is at least 44 × 44.",
        fail: "Give the Pressable a minWidth and minHeight of at least 44 (or a hitSlop).",
      },
    },
  ],
};

/* ===================================================================== */
/* 7 · Read the AI's JSON safely                                         */
/* ===================================================================== */

const FRIENDLY_FALLBACK = /\b(?:sorry|could not|couldn.t|try again)\b/i;

const safeJson: DailyChallenge = {
  id: "safe-json",
  title: "Read the AI's JSON without crashing",
  minutes: 10,
  topic: "Structured output",
  task: "The AI is asked to answer in JSON, but sometimes it sends broken JSON and the app crashes. Read the reply safely: if it can't be read, show a friendly message such as \"Sorry, that answer could not be read.\" instead of crashing.",
  checks: [
    "Broken JSON no longer crashes the app",
    "When the reply can't be read, the user sees a friendly message",
  ],
  hint: "Let parseSummary return nothing (nil / null) when reading fails, and let the screen show the message in that case.",
  starter: {
    ios: code`
      import SwiftUI

      struct Summary: Decodable {
          let title: String
          let bullets: [String]
      }

      // The AI was asked to reply only with JSON like {"title": "...", "bullets": ["..."]}
      func parseSummary(_ reply: String) -> Summary {
          // TODO: don't crash on broken JSON. Return nil and let the screen show a message
          let data = reply.data(using: .utf8)!
          return try! JSONDecoder().decode(Summary.self, from: data)
      }

      struct SummaryView: View {
          let reply: String
          var body: some View {
              let summary = parseSummary(reply)
              VStack(alignment: .leading) {
                  Text(summary.title).font(.headline)
                  ForEach(summary.bullets, id: \.self) { Text("• \($0)") }
              }
          }
      }
    `,
    android: code`
      @Serializable
      data class Summary(val title: String, val bullets: List<String>)

      // The AI was asked to reply only with JSON like {"title": "...", "bullets": ["..."]}
      fun parseSummary(reply: String): Summary {
          // TODO: don't crash on broken JSON. Return null and let the screen show a message
          return Json.decodeFromString<Summary>(reply)
      }

      @Composable
      fun SummaryCard(reply: String) {
          val summary = parseSummary(reply)
          Column(Modifier.padding(16.dp)) {
              Text(summary.title, style = MaterialTheme.typography.titleMedium)
              summary.bullets.forEach { Text("• $it") }
          }
      }
    `,
    flutter: code`
      import 'dart:convert';

      class Summary {
        Summary(this.title, this.bullets);
        final String title;
        final List<String> bullets;

        factory Summary.fromJson(Map<String, dynamic> json) =>
            Summary(json['title'] as String, List<String>.from(json['bullets'] as List));
      }

      // TODO: don't crash on broken JSON. Return null and let the screen show a message
      Summary parseSummary(String reply) {
        return Summary.fromJson(jsonDecode(reply) as Map<String, dynamic>);
      }

      Widget summaryView(String reply) {
        final summary = parseSummary(reply);
        return Column(children: [
          Text(summary.title),
          for (final b in summary.bullets) Text('• $b'),
        ]);
      }
    `,
    rn: code`
      import { Text, View } from 'react-native';

      type Summary = { title: string; bullets: string[] };

      // TODO: don't crash on broken JSON. Return null and let the screen show a message
      function parseSummary(reply: string): Summary {
        return JSON.parse(reply) as Summary;
      }

      export function SummaryView({ reply }: { reply: string }) {
        const summary = parseSummary(reply);
        return (
          <View>
            <Text style={{ fontWeight: '600' }}>{summary.title}</Text>
            {summary.bullets.map((b) => (
              <Text key={b}>• {b}</Text>
            ))}
          </View>
        );
      }
    `,
  },
  rules: [
    {
      ios: {
        all: [/JSONDecoder/],
        any: [/try\?/, /do\s*\{[\s\S]*?catch/],
        none: [/try!/, /\.utf8\)\s*!(?!=)/],
        pass: "Reading the JSON can fail without crashing (no try! or force unwrap).",
        fail: "Remove try! and the ! after .utf8. Use try? (or do/catch) so bad JSON gives nil.",
      },
      android: {
        all: [/decodeFromString/],
        any: [/runCatching\s*\{[^}]*decodeFromString/, /try\s*\{[\s\S]{0,160}?decodeFromString[\s\S]{0,300}?catch/],
        pass: "Reading the JSON is wrapped so a bad reply can't crash the app.",
        fail: "Wrap decodeFromString in runCatching { } (or try/catch) and return null when it fails.",
      },
      flutter: {
        all: [/try\s*\{[\s\S]{0,200}?jsonDecode[\s\S]{0,300}?(?:catch|\bon\s+\w+)/],
        pass: "jsonDecode is inside try, so a bad reply can't crash the app.",
        fail: "Put jsonDecode and fromJson inside try { } catch (_) { return null; }.",
      },
      rn: {
        all: [/try\s*\{[\s\S]{0,200}?JSON\.parse[\s\S]{0,300}?catch/],
        pass: "JSON.parse is inside try, so a bad reply can't crash the app.",
        fail: "Put JSON.parse inside try { } catch { return null; }.",
      },
    },
    {
      all: {
        all: [FRIENDLY_FALLBACK],
        pass: "There is a friendly message for replies that can't be read.",
        fail: "When parseSummary gives nothing back, show a short, kind sentence (for example starting with \"Sorry\").",
      },
    },
  ],
};

/* ===================================================================== */
/* 8 · On the phone or in the cloud?                                     */
/* ===================================================================== */

function engineIndexes(c: string) {
  const body = fnBody(c, "chooseEngine");
  const offline = Math.min(
    ...[
      /!\s*isOnline\b[\s\S]{0,60}?on_?device/i,
      /isOnline\s*===?\s*false[\s\S]{0,60}?on_?device/i,
      /guard\s+isOnline\s+else\s*\{\s*return\s+\.onDevice/,
    ]
      .map((re) => body.search(re))
      .filter((i) => i >= 0),
    Infinity,
  );
  const priv = body.search(/isPrivate\b[\s\S]{0,60}?on_?device/i);
  const long = body.search(/(?:count|length)\s*>=?\s*2_?000\b[\s\S]{0,60}?cloud/i);
  return { offline, priv, long };
}

const onDeviceOrCloud: DailyChallenge = {
  id: "on-device-or-cloud",
  title: "Choose phone or cloud for each request",
  minutes: 10,
  topic: "On-device AI",
  task: "Finish chooseEngine so the app picks where the AI runs. No internet or private text: run on the phone. Long text (over 2,000 characters) that is not private: send to the cloud. Everything else can stay on the phone.",
  checks: [
    "No internet → on the phone",
    "Private text → on the phone, even when online",
    "Long text (over 2,000 characters) → the cloud",
  ],
  hint: "Check the \"must stay on the phone\" cases first (offline, private). Only then look at the text length.",
  starter: {
    ios: code`
      enum Engine { case onDevice, cloud }

      struct AIRequest {
          let text: String
          let isPrivate: Bool
      }

      // Used like this:
      // let engine = chooseEngine(AIRequest(text: note.text, isPrivate: note.isPrivate), isOnline: network.isOnline)

      func chooseEngine(_ request: AIRequest, isOnline: Bool) -> Engine {
          // TODO: no internet → .onDevice
          // TODO: private text → .onDevice (it must not leave the phone)
          // TODO: text longer than 2000 characters → .cloud
          return .cloud
      }
    `,
    android: code`
      enum class Engine { ON_DEVICE, CLOUD }

      data class AiRequest(val text: String, val isPrivate: Boolean)

      // Used like this:
      // val engine = chooseEngine(AiRequest(note.text, note.isPrivate), isOnline = network.isOnline)

      fun chooseEngine(request: AiRequest, isOnline: Boolean): Engine {
          // TODO: no internet → Engine.ON_DEVICE
          // TODO: private text → Engine.ON_DEVICE (it must not leave the phone)
          // TODO: text longer than 2000 characters → Engine.CLOUD
          return Engine.CLOUD
      }
    `,
    flutter: code`
      enum Engine { onDevice, cloud }

      class AiRequest {
        const AiRequest(this.text, {this.isPrivate = false});
        final String text;
        final bool isPrivate;
      }

      // Used like this:
      // final engine = chooseEngine(AiRequest(note.text, isPrivate: note.isPrivate), isOnline: online);

      Engine chooseEngine(AiRequest request, {required bool isOnline}) {
        // TODO: no internet → Engine.onDevice
        // TODO: private text → Engine.onDevice (it must not leave the phone)
        // TODO: text longer than 2000 characters → Engine.cloud
        return Engine.cloud;
      }
    `,
    rn: code`
      export type Engine = 'onDevice' | 'cloud';

      export type AiRequest = { text: string; isPrivate: boolean };

      // Used like this:
      // const engine = chooseEngine({ text: note.text, isPrivate: note.isPrivate }, isOnline);

      export function chooseEngine(request: AiRequest, isOnline: boolean): Engine {
        // TODO: no internet → 'onDevice'
        // TODO: private text → 'onDevice' (it must not leave the phone)
        // TODO: text longer than 2000 characters → 'cloud'
        return 'cloud';
      }
    `,
  },
  rules: [
    {
      all: {
        test: (c) => {
          const { offline, long } = engineIndexes(c);
          return offline < Infinity && (long < 0 || offline < long);
        },
        pass: "When there is no internet, the request stays on the phone.",
        fail: "First check isOnline: when it is false, return the on-device choice.",
      },
    },
    {
      all: {
        test: (c) => {
          const { priv, long } = engineIndexes(c);
          return priv >= 0 && (long < 0 || priv < long);
        },
        pass: "Private text stays on the phone, and this is checked before the length.",
        fail: "Check request.isPrivate before the length check, and return the on-device choice.",
      },
    },
    {
      all: {
        test: (c) => engineIndexes(c).long >= 0,
        pass: "Text over 2,000 characters goes to the cloud.",
        fail: "Compare the text length with 2000 and return the cloud choice when it is longer.",
      },
    },
  ],
};

/* ===================================================================== */
/* 9 · Your first tests                                                  */
/* ===================================================================== */

const TITLE_CALL = /shortTitle\(\s*(?:"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)')\s*\)/g;
const ASSERTS = /#expect|XCTAssert|assertEquals|assertThat|\bexpect\s*\(/;

function titleArgs(c: string): string[] {
  return [...c.matchAll(TITLE_CALL)].map((m) => m[1] ?? m[2] ?? "");
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const firstTests: DailyChallenge = {
  id: "first-tests",
  title: "Write three small tests for chat titles",
  minutes: 10,
  topic: "Testing",
  task: "shortTitle(text) makes a chat title from the first message: empty text becomes \"New chat\", 30 characters or less stays the same, and longer text is cut to 30 characters plus \"…\". Write three tests, one for each case.",
  checks: [
    "A test shows that a short text stays the same",
    "A test checks a long text (over 30 characters) that gets cut and ends with \"…\"",
    "A test checks that empty text becomes \"New chat\"",
  ],
  hint: "Each test calls shortTitle with one example text and compares the result with the exact answer you expect.",
  starter: {
    ios: code`
      import Testing
      @testable import ChatApp

      // The function you are testing (already in the app):
      //   func shortTitle(_ text: String) -> String
      //   - "" (or only spaces)    → "New chat"
      //   - 30 characters or less  → the same text
      //   - longer                 → the first 30 characters + "…"

      @Test func shortTextStaysTheSame() {
          // TODO: #expect(shortTitle("Hello") == "Hello")
      }

      // TODO: add a test for a long text (more than 30 characters)

      // TODO: add a test for an empty text
    `,
    android: code`
      import org.junit.Assert.assertEquals
      import org.junit.Test

      // The function you are testing (already in the app):
      //   fun shortTitle(text: String): String
      //   - "" (or only spaces)    → "New chat"
      //   - 30 characters or less  → the same text
      //   - longer                 → the first 30 characters + "…"

      class ShortTitleTest {
          @Test
          fun shortTextStaysTheSame() {
              // TODO: assertEquals("Hello", shortTitle("Hello"))
          }

          // TODO: add a test for a long text (more than 30 characters)

          // TODO: add a test for an empty text
      }
    `,
    flutter: code`
      import 'package:flutter_test/flutter_test.dart';
      import 'package:chat_app/titles.dart';

      // The function you are testing (already in the app):
      //   String shortTitle(String text)
      //   - '' (or only spaces)    → 'New chat'
      //   - 30 characters or less  → the same text
      //   - longer                 → the first 30 characters + '…'

      void main() {
        test('short text stays the same', () {
          // TODO: expect(shortTitle('Hello'), 'Hello');
        });

        // TODO: add a test for a long text (more than 30 characters)

        // TODO: add a test for an empty text
      }
    `,
    rn: code`
      import { shortTitle } from './titles';

      // The function you are testing (already in the app):
      //   shortTitle(text: string): string
      //   - '' (or only spaces)    → 'New chat'
      //   - 30 characters or less  → the same text
      //   - longer                 → the first 30 characters + '…'

      test('short text stays the same', () => {
        // TODO: expect(shortTitle('Hello')).toBe('Hello');
      });

      // TODO: add a test for a long text (more than 30 characters)

      // TODO: add a test for an empty text
    `,
  },
  rules: [
    {
      all: {
        test: (c) =>
          ASSERTS.test(c) &&
          titleArgs(c).some((a) => a.trim() !== "" && a.length <= 30 && count(c, new RegExp(`["']${escapeRe(a)}["']`)) >= 2),
        pass: "A short text is checked and expected to stay the same.",
        fail: "Add a check that calls shortTitle with a short text and expects the very same text back.",
      },
    },
    {
      all: {
        test: (c) =>
          ASSERTS.test(c) &&
          (titleArgs(c).some((a) => a.length > 30) || /shortTitle\([^)]*(?:repeating|repeat\(|padEnd|\*\s*\d)/.test(c)) &&
          /…|\\u2026|\\u\{2026\}/.test(c),
        pass: "A long text is checked, and the expected title ends with \"…\".",
        fail: "Add a check with a text longer than 30 characters; the expected answer should end with \"…\".",
      },
    },
    {
      all: {
        test: (c) => ASSERTS.test(c) && titleArgs(c).some((a) => a.trim() === "") && /["']New chat["']/.test(c),
        pass: "Empty text is checked and expected to give \"New chat\".",
        fail: "Add a check that calls shortTitle with an empty text and expects \"New chat\".",
      },
    },
  ],
};

/* ===================================================================== */
/* 10 · Dark mode colors                                                 */
/* ===================================================================== */

const IOS_SEMANTIC_FG = /foreground(?:Color|Style)\(\s*(?:\.primary|\.secondary|Color\(\s*(?:uiColor:\s*)?\.(?:label|secondaryLabel)\s*\))/;
const IOS_SEMANTIC_BG =
  /\.background\(\s*(?:Color\(\s*(?:uiColor:\s*)?\.(?:systemBackground|secondarySystemBackground|tertiarySystemBackground|systemGray6)\s*\)|\.(?:regularMaterial|thinMaterial|ultraThinMaterial|thickMaterial|background|bar)|\.fill\.)/;

const darkModeColors: DailyChallenge = {
  id: "dark-mode-colors",
  title: "Make the reply card work in dark mode",
  minutes: 10,
  topic: "Layout",
  task: "This card uses fixed colors: a white background and black text. In dark mode it becomes a bright white box that hurts the eyes. Use the system or theme colors, so the card looks right in both light and dark mode.",
  checks: [
    "No fixed white or black colors are left",
    "The background and text use colors that follow light and dark mode",
  ],
  hint: "Each platform has colors that change by themselves in dark mode (system colors or the theme's color scheme). Use those instead of white and black.",
  starter: {
    ios: code`
      import SwiftUI

      struct ReplyCard: View {
          let reply: String

          var body: some View {
              Text(reply)
                  .foregroundColor(.black)   // TODO: use a color that follows dark mode
                  .padding()
                  .background(Color.white)   // TODO: same here
                  .cornerRadius(12)
          }
      }
    `,
    android: code`
      @Composable
      fun ReplyCard(reply: String) {
          Text(
              reply,
              color = Color.Black, // TODO: use a theme color
              modifier = Modifier
                  .background(Color.White, RoundedCornerShape(12.dp)) // TODO: use a theme color
                  .padding(16.dp),
          )
      }
    `,
    flutter: code`
      class ReplyCard extends StatelessWidget {
        const ReplyCard({super.key, required this.reply});
        final String reply;

        @override
        Widget build(BuildContext context) {
          return Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white, // TODO: use a theme color
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(reply, style: const TextStyle(color: Colors.black)), // TODO: theme color
          );
        }
      }
    `,
    rn: code`
      import { Text, View } from 'react-native';

      export function ReplyCard({ reply }: { reply: string }) {
        // TODO: read the color scheme with useColorScheme() and pick colors for light and dark
        return (
          <View style={{ backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12 }}>
            <Text style={{ color: '#000000' }}>{reply}</Text>
          </View>
        );
      }
    `,
  },
  rules: [
    {
      ios: {
        all: [/\.background\(/],
        none: [/\.(?:black|white)\b/, /Color\(\s*red:/],
        pass: "No fixed white or black is left on the card.",
        fail: "Remove .black and .white; they do not change in dark mode.",
      },
      android: {
        all: [/background|Surface\s*\(|Card\s*\(/],
        none: [/Color\.(?:Black|White)\b/, /Color\(\s*0x[Ff]{2}(?:000000|[Ff]{6})\s*\)/],
        pass: "No fixed white or black is left on the card.",
        fail: "Remove Color.White and Color.Black; they do not change in dark mode.",
      },
      flutter: {
        all: [/decoration|Card\s*\(/],
        none: [/Colors\.(?:white|black)\b/, /Color\(\s*0x[Ff]{2}(?:000000|[Ff]{6})\s*\)/],
        pass: "No fixed white or black is left on the card.",
        fail: "Remove Colors.white and Colors.black; they do not change in dark mode.",
      },
      rn: {
        all: [/backgroundColor/],
        none: [/(?:backgroundColor|color)\s*:\s*['"]/],
        pass: "No color is fixed to one value for both modes.",
        fail: "backgroundColor and color are still one fixed value. Pick them based on the color scheme.",
      },
    },
    {
      ios: {
        all: [IOS_SEMANTIC_BG],
        test: (c) => !/foreground(?:Color|Style)\(/.test(c) || IOS_SEMANTIC_FG.test(c),
        pass: "The card uses system colors that follow dark mode.",
        fail: "Use a system background such as Color(.secondarySystemBackground) and .primary for the text.",
      },
      android: {
        any: [/MaterialTheme\.colorScheme\.\w+/, /\b(?:Surface|Card|ElevatedCard)\s*\(/],
        test: (c) => [...c.matchAll(/\bcolor\s*=\s*([\w.]+)/g)].every((m) => /^(?:MaterialTheme\.colorScheme\.|LocalContentColor)/.test(m[1])),
        pass: "The card uses MaterialTheme colors that follow dark mode.",
        fail: "Use MaterialTheme.colorScheme colors (for example surfaceVariant and onSurfaceVariant).",
      },
      flutter: {
        all: [/Theme\.of\(\s*context\s*\)|\bCard\s*\(/],
        none: [/color\s*:\s*(?:const\s+)?(?:Colors\.|Color\()/],
        pass: "The card uses theme colors that follow dark mode.",
        fail: "Read the colors from Theme.of(context).colorScheme (for example surfaceContainerHighest and onSurface).",
      },
      rn: {
        any: [/useColorScheme\s*\(\s*\)[\s\S]*['"]dark['"]/, /\buseTheme\s*\(/, /PlatformColor\s*\(/],
        pass: "The colors change with the light or dark color scheme.",
        fail: "Call useColorScheme() and choose different colors when it is 'dark'.",
      },
    },
  ],
};

/* ===================================================================== */
/* 11 · Show "Thinking…" before the first word                           */
/* ===================================================================== */

const thinkingIndicator: DailyChallenge = {
  id: "thinking-indicator",
  title: "Show \"Thinking…\" before the first word",
  minutes: 10,
  topic: "Streaming",
  task: "After the user taps Send, nothing happens for a second or two until the first word arrives, so people tap again. Show a small \"Thinking…\" line from the moment they tap Send, and hide it as soon as the first piece of the reply arrives.",
  checks: [
    "A \"Thinking…\" line shows while waiting",
    "It goes away when the first piece of the reply arrives",
  ],
  hint: "Use the waiting flag: set it to true when sending, show the line while it is true, and set it to false inside the loop, before you add the piece.",
  starter: {
    ios: code`
      import SwiftUI

      struct ChatView: View {
          @State private var reply = ""
          @State private var isWaiting = false

          var body: some View {
              VStack(alignment: .leading, spacing: 12) {
                  // TODO: if isWaiting, show ProgressView() and Text("Thinking…")
                  Text(reply)
                  Button("Send") { Task { await send() } }
              }
              .padding()
          }

          func send() async {
              reply = ""
              // TODO: set isWaiting to true
              do {
                  for try await piece in replyStream(to: "Hello") {
                      // TODO: the first piece is here, so set isWaiting to false
                      reply += piece
                  }
              } catch {
                  reply = "Sorry, something went wrong."
              }
          }
      }
    `,
    android: code`
      class ChatViewModel : ViewModel() {
          var reply by mutableStateOf("")
              private set
          var isWaiting by mutableStateOf(false)
              private set

          fun send(prompt: String) {
              reply = ""
              // TODO: set isWaiting to true
              viewModelScope.launch {
                  replyStream(prompt).collect { piece ->
                      // TODO: the first piece is here, so set isWaiting to false
                      reply += piece
                  }
              }
          }
      }

      @Composable
      fun ChatScreen(vm: ChatViewModel = viewModel()) {
          Column(Modifier.padding(16.dp)) {
              // TODO: if vm.isWaiting, show a small spinner and Text("Thinking…")
              Text(vm.reply)
              Button(onClick = { vm.send("Hello") }) { Text("Send") }
          }
      }
    `,
    flutter: code`
      class _ChatScreenState extends State<ChatScreen> {
        String _reply = '';
        bool _waiting = false;

        Future<void> _send() async {
          setState(() => _reply = '');
          // TODO: set _waiting to true (inside setState)
          await for (final piece in replyStream('Hello')) {
            // TODO: the first piece is here, so set _waiting to false
            setState(() => _reply += piece);
          }
        }

        @override
        Widget build(BuildContext context) {
          return Column(children: [
            // TODO: if _waiting, show a small spinner and Text('Thinking…')
            Text(_reply),
            FilledButton(onPressed: _send, child: const Text('Send')),
          ]);
        }
      }
    `,
    rn: code`
      import { useState } from 'react';
      import { ActivityIndicator, Button, Text, View } from 'react-native';

      export function ChatScreen() {
        const [reply, setReply] = useState('');
        const [waiting, setWaiting] = useState(false);

        async function send() {
          setReply('');
          // TODO: set waiting to true
          await streamReply('Hello', (piece) => {
            // TODO: the first piece is here, so set waiting to false
            setReply((r) => r + piece);
          });
        }

        return (
          <View style={{ padding: 16, gap: 12 }}>
            {/* TODO: while waiting, show <ActivityIndicator /> and <Text>Thinking…</Text> */}
            <Text>{reply}</Text>
            <Button title="Send" onPress={send} />
          </View>
        );
      }
    `,
  },
  rules: [
    {
      ios: {
        all: [/Thinking/, /\bisWaiting\s*=\s*true/],
        any: [/if\s+isWaiting\b/, /isWaiting\s*\?/],
        pass: "\"Thinking…\" shows while isWaiting is true, and send() turns it on.",
        fail: "Set isWaiting = true in send(), and show the \"Thinking…\" text inside if isWaiting { }.",
      },
      android: {
        all: [/Thinking/, /\bisWaiting\s*=\s*true/],
        any: [/if\s*\(\s*(?:vm\.)?isWaiting\s*\)/, /AnimatedVisibility\s*\(\s*(?:visible\s*=\s*)?(?:vm\.)?isWaiting/],
        pass: "\"Thinking…\" shows while isWaiting is true, and send() turns it on.",
        fail: "Set isWaiting = true in send(), and show the \"Thinking…\" text inside if (vm.isWaiting) { }.",
      },
      flutter: {
        all: [/Thinking/, /\b_waiting\s*=\s*true/],
        any: [/if\s*\(\s*_waiting\s*\)/, /_waiting\s*\?/],
        pass: "\"Thinking…\" shows while _waiting is true, and _send() turns it on.",
        fail: "Set _waiting = true (in setState) in _send(), and add if (_waiting) Text('Thinking…') to the column.",
      },
      rn: {
        all: [/Thinking/, /setWaiting\(\s*true\s*\)/],
        any: [/\bwaiting\s*&&/, /\bwaiting\s*\?/],
        pass: "\"Thinking…\" shows while waiting is true, and send() turns it on.",
        fail: "Call setWaiting(true) in send(), and show {waiting && …Thinking…} in the view.",
      },
    },
    {
      ios: {
        test: (c) => inOrder(c, /\bisWaiting\s*=\s*true/, /(?<!var\s+)\bisWaiting\s*=\s*false/, /\breply\s*\+=/),
        pass: "isWaiting turns false when the first piece arrives.",
        fail: "Inside the for loop, set isWaiting = false before reply += piece.",
      },
      android: {
        test: (c) => inOrder(c, /\bisWaiting\s*=\s*true/, /\bisWaiting\s*=\s*false/, /\breply\s*\+=/),
        pass: "isWaiting turns false when the first piece arrives.",
        fail: "Inside collect { }, set isWaiting = false before reply += piece.",
      },
      flutter: {
        test: (c) => inOrder(c, /\b_waiting\s*=\s*true/, /(?<!bool\s+)\b_waiting\s*=\s*false/, /_reply\s*\+=/),
        pass: "_waiting turns false when the first piece arrives.",
        fail: "Inside the await for loop, set _waiting = false (in setState) before adding the piece.",
      },
      rn: {
        test: (c) => inOrder(c, /setWaiting\(\s*true\s*\)/, /setWaiting\(\s*false\s*\)/, /setReply\(\s*\(?\s*\w+\s*\)?\s*=>\s*\w+\s*\+/),
        pass: "waiting turns false when the first piece arrives.",
        fail: "Inside the piece callback, call setWaiting(false) before adding the piece.",
      },
    },
  ],
};

/* ===================================================================== */
/* 12 · Hide personal details before sending                             */
/* ===================================================================== */

const hidePersonalInfo: DailyChallenge = {
  id: "hide-personal-info",
  title: "Hide emails and phone numbers before sending",
  minutes: 10,
  topic: "Privacy",
  task: "Before the text goes to the AI, replace email addresses with [email] and phone numbers with [phone]. The AI does not need them to help. Then make sure sendToAI sends the cleaned text.",
  checks: [
    "Email addresses are replaced with [email]",
    "Phone numbers are replaced with [phone]",
    "sendToAI sends the cleaned text, not the original",
  ],
  hint: "Use a regular expression for each one: an email has text, then @, then a domain; a phone number is a long run of digits (spaces and dashes allowed).",
  starter: {
    ios: code`
      import Foundation

      /// Removes personal details before the text leaves the phone.
      /// "Mail me at name@example.com or 012 345 678" → "Mail me at [email] or [phone]"
      func redact(_ text: String) -> String {
          // TODO: replace emails with "[email]"
          // TODO: replace phone numbers (8 or more digits, spaces or dashes allowed) with "[phone]"
          return text
      }

      func sendToAI(_ text: String) async throws -> String {
          // TODO: send the cleaned text, not the original
          try await api.post("/chat", body: ["message": text])
      }
    `,
    android: code`
      /**
       * Removes personal details before the text leaves the phone.
       * "Mail me at name@example.com or 012 345 678" → "Mail me at [email] or [phone]"
       */
      fun redact(text: String): String {
          // TODO: replace emails with "[email]"
          // TODO: replace phone numbers (8 or more digits, spaces or dashes allowed) with "[phone]"
          return text
      }

      suspend fun sendToAI(text: String): String {
          // TODO: send the cleaned text, not the original
          return api.chat(ChatBody(message = text))
      }
    `,
    flutter: code`
      /// Removes personal details before the text leaves the phone.
      /// 'Mail me at name@example.com or 012 345 678' → 'Mail me at [email] or [phone]'
      String redact(String text) {
        // TODO: replace emails with '[email]'
        // TODO: replace phone numbers (8 or more digits, spaces or dashes allowed) with '[phone]'
        return text;
      }

      Future<String> sendToAI(String text) async {
        // TODO: send the cleaned text, not the original
        return api.chat({'message': text});
      }
    `,
    rn: code`
      /**
       * Removes personal details before the text leaves the phone.
       * 'Mail me at name@example.com or 012 345 678' → 'Mail me at [email] or [phone]'
       */
      export function redact(text: string): string {
        // TODO: replace emails with '[email]'
        // TODO: replace phone numbers (8 or more digits, spaces or dashes allowed) with '[phone]'
        return text;
      }

      export async function sendToAI(text: string): Promise<string> {
        // TODO: send the cleaned text, not the original
        return api.chat({ message: text });
      }
    `,
  },
  rules: [
    {
      all: {
        all: [/\[email\]/, /[+\]]@|@[[\\]/],
        pass: "Emails are matched with a pattern and replaced with [email].",
        fail: "Add a pattern that finds emails (something@domain) and replace them with [email].",
      },
    },
    {
      all: {
        all: [/\[phone\]/, /\\d/],
        pass: "Phone numbers are matched with a digit pattern and replaced with [phone].",
        fail: "Add a pattern for long runs of digits (\\d) and replace them with [phone].",
      },
    },
    {
      all: {
        test: (c) => count(c, /\bredact\s*\(/) >= 2 && /\bredact\s*\(/.test(after(c, /\bsendToAI\b/)),
        pass: "sendToAI passes the text through redact first.",
        fail: "In sendToAI, send redact(text) instead of text.",
      },
    },
  ],
};

/* ===================================================================== */
/* 13 · Stable ids for list rows                                         */
/* ===================================================================== */

const stableListIds: DailyChallenge = {
  id: "stable-list-ids",
  title: "Give each message row a stable id",
  minutes: 10,
  topic: "Lists",
  task: "The message list uses each row's position (0, 1, 2…) as its id. When a new message is added at the top, rows get mixed up and animations go to the wrong place. Use each message's own id instead.",
  checks: [
    "Each row uses the message's id",
    "No row uses its position (index) as its id",
  ],
  hint: "Every message already has an id that never changes. Tell the list to use it.",
  starter: {
    ios: code`
      import SwiftUI

      struct Message {
          let id: UUID
          let text: String
          let fromMe: Bool
      }

      struct MessageList: View {
          let messages: [Message]

          var body: some View {
              ScrollView {
                  LazyVStack(spacing: 8) {
                      // TODO: use each message's id, not its position
                      ForEach(messages.indices, id: \.self) { i in
                          Text(messages[i].text)
                              .frame(maxWidth: .infinity, alignment: messages[i].fromMe ? .trailing : .leading)
                      }
                  }
              }
          }
      }
    `,
    android: code`
      data class Message(val id: String, val text: String, val fromMe: Boolean)

      @Composable
      fun MessageList(messages: List<Message>) {
          LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
              // TODO: give each row a stable key: the message id
              itemsIndexed(messages) { index, message ->
                  Text(
                      message.text,
                      modifier = Modifier.fillMaxWidth(),
                      textAlign = if (message.fromMe) TextAlign.End else TextAlign.Start,
                  )
              }
          }
      }
    `,
    flutter: code`
      class MessageList extends StatelessWidget {
        const MessageList({super.key, required this.messages});
        final List<Message> messages;

        @override
        Widget build(BuildContext context) {
          return ListView.builder(
            itemCount: messages.length,
            itemBuilder: (context, i) {
              final m = messages[i];
              // TODO: use the message id for the key, not its position
              return Align(
                key: ValueKey(i),
                alignment: m.fromMe ? Alignment.centerRight : Alignment.centerLeft,
                child: Text(m.text),
              );
            },
          );
        }
      }
    `,
    rn: code`
      import { FlatList, Text } from 'react-native';

      type Message = { id: string; text: string; fromMe: boolean };

      export function MessageList({ messages }: { messages: Message[] }) {
        return (
          <FlatList
            data={messages}
            // TODO: use the message id, not its position
            keyExtractor={(item, index) => String(index)}
            renderItem={({ item }) => (
              <Text style={{ alignSelf: item.fromMe ? 'flex-end' : 'flex-start' }}>{item.text}</Text>
            )}
          />
        );
      }
    `,
  },
  rules: [
    {
      ios: {
        test: (c) =>
          /ForEach\(\s*messages\s*,\s*id:\s*\\\.id\s*\)/.test(c) ||
          (/ForEach\(\s*messages\s*\)/.test(c) && /struct\s+Message\s*:[^{]*Identifiable/.test(c)),
        pass: "ForEach goes over the messages and uses their id.",
        fail: "Loop over messages directly with ForEach, using id: \\.id (or make Message Identifiable).",
      },
      android: {
        any: [/key\s*=\s*\{[^}]*\.id\s*\}/],
        pass: "Each row uses the message id as its key.",
        fail: "Pass key = { … message id … } to items(...) or itemsIndexed(...).",
      },
      flutter: {
        any: [/(?:Value|Object)Key\(\s*(?:\w+|\w+\[\s*\w+\s*\])\.id\s*\)/],
        pass: "Each row's key is made from the message id.",
        fail: "Use ValueKey(...) with the message's id, not with i.",
      },
      rn: {
        any: [/keyExtractor\s*=\s*\{\s*\(?\s*(\w+)[^)=]*\)?\s*=>\s*\1\.id\b/, /keyExtractor\s*=\s*\{\s*\(\s*\{\s*id\s*\}\s*\)\s*=>\s*id\b/],
        pass: "keyExtractor returns the message id.",
        fail: "Make keyExtractor return the message's id.",
      },
    },
    {
      ios: {
        all: [/ForEach/],
        none: [/\.indices/, /\.enumerated\(\)/, /id:\s*\\\.offset/],
        pass: "Positions are no longer used as ids.",
        fail: "Stop looping over messages.indices; loop over the messages themselves.",
      },
      android: {
        all: [/key\s*=/],
        none: [/itemsIndexed\s*\(\s*messages\s*\)\s*\{/, /key\s*=\s*\{[^}]*\bindex\b[^}]*\}/],
        pass: "The key no longer depends on the position.",
        fail: "A row without a key (or with the index as key) still uses its position.",
      },
      flutter: {
        all: [/Key\(/],
        none: [/(?:Value|Object)Key\(\s*(?:i|index)\s*\)/],
        pass: "The key no longer depends on the position.",
        fail: "ValueKey(i) uses the position. Use the message's id instead.",
      },
      rn: {
        all: [/keyExtractor/],
        none: [/=>\s*(?:String\(\s*index\s*\)|index\.toString\(\)|`\$\{index\}`|index\b)/],
        pass: "The key no longer depends on the position.",
        fail: "keyExtractor still uses index. Use the item's id instead.",
      },
    },
  ],
};

/* ===================================================================== */
/* 14 · Smart retry rules                                                */
/* ===================================================================== */

const RETRY_5XX: RegExp[] = [
  /\b500\s*(?:\.\.\.|\.\.<|\.\.|until)\s*(?:599|600)\b/,
  />=\s*500\b[\s\S]{0,40}?<=?\s*(?:599|600)\b/,
  /~\/\s*100\s*==\s*5\b/,
  /\/\s*100\s*\)?\s*===?\s*5\b/,
];

const retryRules: DailyChallenge = {
  id: "retry-rules",
  title: "Retry only when it can help",
  minutes: 10,
  topic: "Errors",
  task: "The app retries every failed request, forever, with the same short wait. Change shouldRetry so it only retries 429 and server errors (500–599), never after the 3rd attempt. Then make each wait longer than the one before.",
  checks: [
    "It stops after 3 attempts",
    "Only 429 and 500–599 are retried",
    "Each retry waits longer than the one before",
  ],
  hint: "Errors like 400 or 401 will fail again the same way, so retrying them only wastes time. Doubling the wait (1 s, 2 s, 4 s) is a common pattern.",
  starter: {
    ios: code`
      /// status is the HTTP status code of the failed request.
      /// attempt is how many tries have been made so far (it starts at 1).
      func shouldRetry(status: Int, attempt: Int) -> Bool {
          // TODO: stop after 3 attempts
          // TODO: retry only 429 and 500...599
          return true
      }

      /// How long to wait before the next try.
      func waitBeforeRetry(attempt: Int) -> Duration {
          // TODO: wait longer each time (1 s, 2 s, 4 s…)
          return .seconds(1)
      }
    `,
    android: code`
      /** status is the HTTP status code of the failed request.
       *  attempt is how many tries have been made so far (it starts at 1). */
      fun shouldRetry(status: Int, attempt: Int): Boolean {
          // TODO: stop after 3 attempts
          // TODO: retry only 429 and 500..599
          return true
      }

      /** How long to wait (in milliseconds) before the next try. */
      fun waitBeforeRetryMs(attempt: Int): Long {
          // TODO: wait longer each time (1000, 2000, 4000…)
          return 1000L
      }
    `,
    flutter: code`
      /// status is the HTTP status code of the failed request.
      /// attempt is how many tries have been made so far (it starts at 1).
      bool shouldRetry(int status, int attempt) {
        // TODO: stop after 3 attempts
        // TODO: retry only 429 and 500 to 599
        return true;
      }

      /// How long to wait before the next try.
      Duration waitBeforeRetry(int attempt) {
        // TODO: wait longer each time (1 s, 2 s, 4 s…)
        return const Duration(seconds: 1);
      }
    `,
    rn: code`
      /**
       * status is the HTTP status code of the failed request.
       * attempt is how many tries have been made so far (it starts at 1).
       */
      export function shouldRetry(status: number, attempt: number): boolean {
        // TODO: stop after 3 attempts
        // TODO: retry only 429 and 500 to 599
        return true;
      }

      /** How long to wait (in milliseconds) before the next try. */
      export function waitBeforeRetryMs(attempt: number): number {
        // TODO: wait longer each time (1000, 2000, 4000…)
        return 1000;
      }
    `,
  },
  rules: [
    {
      all: {
        test: (c) => {
          const body = fnBody(c, "shouldRetry");
          return /\battempt\s*(?:>=\s*3|>\s*2|<\s*3|<=\s*2)\b/.test(body) || /\b(?:3\s*<=|2\s*<|3\s*>|2\s*>=)\s*attempt\b/.test(body);
        },
        pass: "shouldRetry says no once 3 attempts have been made.",
        fail: "Compare attempt with 3, and return false when there have already been 3 tries.",
      },
    },
    {
      all: {
        test: (c) => {
          const body = fnBody(c, "shouldRetry");
          const lastLine = body.trim().split("\n").pop()?.trim() ?? "";
          return /\b429\b/.test(body) && RETRY_5XX.some((re) => re.test(body)) && !/^return\s+true\s*;?$/.test(lastLine);
        },
        pass: "Only 429 and 500–599 are retried; everything else stops.",
        fail: "Return true only for 429 and for 500 to 599, and false for every other status.",
      },
    },
    {
      all: {
        test: (c) => count(fnBody(c, "waitBeforeRetry\\w{0,40}"), /\battempt\b/) >= 2,
        pass: "The wait grows with the attempt number.",
        fail: "Use attempt to work out the wait, so each try waits longer (for example by doubling).",
      },
    },
  ],
};

/* ===================================================================== */
/* 15 · A clearer prompt                                                 */
/* ===================================================================== */

const clearPrompt: DailyChallenge = {
  id: "clear-prompt",
  title: "Give the AI clear rules",
  minutes: 10,
  topic: "Prompts",
  task: "Right now the app sends only the user's text, so answers are long and sometimes made up. Add a system message before it that says: use plain, simple English; answer in at most 3 bullet points; if you are not sure, say \"I don't know\".",
  checks: [
    "A system message comes before the user's text",
    "It asks for plain English and at most 3 bullet points",
    "It tells the AI to say \"I don't know\" when it is not sure",
  ],
  hint: "The system message is the place for rules that hold for every answer. Keep the user's text in its own \"user\" message.",
  starter: {
    ios: code`
      struct ChatMessage: Encodable {
          let role: String     // "system", "user" or "assistant"
          let content: String
      }

      func buildPrompt(for text: String) -> [ChatMessage] {
          // TODO: add a system message first, with clear rules:
          //   - use plain, simple English
          //   - answer in at most 3 bullet points
          //   - if you are not sure, say "I don't know"
          return [
              ChatMessage(role: "user", content: text),
          ]
      }
    `,
    android: code`
      @Serializable
      data class ChatMessage(val role: String, val content: String) // role: "system", "user" or "assistant"

      fun buildPrompt(text: String): List<ChatMessage> {
          // TODO: add a system message first, with clear rules:
          //   - use plain, simple English
          //   - answer in at most 3 bullet points
          //   - if you are not sure, say "I don't know"
          return listOf(
              ChatMessage(role = "user", content = text),
          )
      }
    `,
    flutter: code`
      class ChatMessage {
        const ChatMessage(this.role, this.content); // role: 'system', 'user' or 'assistant'
        final String role;
        final String content;

        Map<String, String> toJson() => {'role': role, 'content': content};
      }

      List<ChatMessage> buildPrompt(String text) {
        // TODO: add a system message first, with clear rules:
        //   - use plain, simple English
        //   - answer in at most 3 bullet points
        //   - if you are not sure, say "I don't know"
        return [
          ChatMessage('user', text),
        ];
      }
    `,
    rn: code`
      type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

      export function buildPrompt(text: string): ChatMessage[] {
        // TODO: add a system message first, with clear rules:
        //   - use plain, simple English
        //   - answer in at most 3 bullet points
        //   - if you are not sure, say "I don't know"
        return [
          { role: 'user', content: text },
        ];
      }
    `,
  },
  rules: [
    {
      all: {
        test: (c) => {
          const body = after(c, /buildPrompt/);
          return inOrder(body, /["']system["']/, /["']user["']/);
        },
        pass: "A system message comes first, then the user's text.",
        fail: "Add a message with the role \"system\" before the \"user\" message.",
      },
    },
    {
      all: {
        all: [/\b(?:3|three)\b[^\n]{0,20}bullet/i, /\b(?:plain|simple)\b/i],
        pass: "The rules ask for plain English and at most 3 bullet points.",
        fail: "In the system message, ask for plain (simple) English and at most 3 bullet points.",
      },
    },
    {
      all: {
        all: [/don.t know/i],
        pass: "The AI is told it may say \"I don't know\".",
        fail: "Tell the AI what to say when it is not sure (\"I don't know\").",
      },
    },
  ],
};

/* ===================================================================== */
/* 16 · Ask before uploading a photo                                     */
/* ===================================================================== */

const askBeforeUpload: DailyChallenge = {
  id: "ask-before-upload",
  title: "Ask before sending a photo to the AI",
  minutes: 10,
  topic: "Privacy",
  task: "The app sends the user's photo to the cloud AI as soon as they tap Describe. Ask first: show a short dialog with \"Allow\" and \"Not now\". Upload only after Allow, and save the choice so you don't ask every time.",
  checks: [
    "A dialog with \"Allow\" and \"Not now\" asks before the photo is sent",
    "The photo is uploaded only after the user allows it",
    "The choice is saved on the phone",
  ],
  hint: "First read the saved choice. If the user already said yes, upload. If not, show the dialog, and only upload (and save the yes) from the Allow button.",
  starter: {
    ios: code`
      import SwiftUI

      struct PhotoHelperView: View {
          let photo: UIImage
          let upload: (UIImage) async -> Void
          @State private var showConsent = false
          // TODO: remember the choice, for example with @AppStorage("photoConsent")

          var body: some View {
              Button("Describe this photo") {
                  // TODO: if the user has not said yes yet, show the dialog instead
                  Task { await upload(photo) }
              }
              // TODO: .alert("Send this photo to the AI?", isPresented: $showConsent)
              //       with an "Allow" button and a "Not now" button
          }
      }
    `,
    android: code`
      @Composable
      fun PhotoHelper(photo: Bitmap, prefs: SharedPreferences, upload: (Bitmap) -> Unit) {
          var showConsent by remember { mutableStateOf(false) }

          Button(onClick = {
              // TODO: if the user has not said yes yet, show the dialog instead
              upload(photo)
          }) { Text("Describe this photo") }

          // TODO: if (showConsent) show an AlertDialog with "Allow" and "Not now"
          // TODO: save the yes: prefs.edit().putBoolean("photoConsent", true).apply()
      }
    `,
    flutter: code`
      class PhotoHelper extends StatelessWidget {
        const PhotoHelper({super.key, required this.photo, required this.upload});
        final File photo;
        final Future<void> Function(File) upload;

        Future<void> _describe(BuildContext context) async {
          // TODO: read 'photoConsent' from SharedPreferences
          // TODO: if not yet allowed, showDialog with 'Allow' and 'Not now' first
          // TODO: save the yes with prefs.setBool('photoConsent', true)
          await upload(photo);
        }

        @override
        Widget build(BuildContext context) {
          return FilledButton(
            onPressed: () => _describe(context),
            child: const Text('Describe this photo'),
          );
        }
      }
    `,
    rn: code`
      import AsyncStorage from '@react-native-async-storage/async-storage';
      import { Alert, Button } from 'react-native';

      type Props = { photo: string; upload: (uri: string) => Promise<void> };

      export function PhotoHelper({ photo, upload }: Props) {
        async function describe() {
          // TODO: read 'photoConsent' from AsyncStorage
          // TODO: if not yet allowed, Alert.alert with 'Not now' and 'Allow' first
          // TODO: save the yes with AsyncStorage.setItem('photoConsent', 'yes')
          await upload(photo);
        }

        return <Button title="Describe this photo" onPress={describe} />;
      }
    `,
  },
  rules: [
    {
      ios: {
        all: [/\.(?:alert|confirmationDialog)\s*\(/, /"Allow"/, /"Not now"/],
        pass: "An alert asks first, with Allow and Not now.",
        fail: "Add an .alert(...) with an \"Allow\" button and a \"Not now\" button.",
      },
      android: {
        all: [/AlertDialog\s*\(/, /"Allow"/, /"Not now"/],
        pass: "An AlertDialog asks first, with Allow and Not now.",
        fail: "Show an AlertDialog with an \"Allow\" button and a \"Not now\" button.",
      },
      flutter: {
        all: [/showDialog\s*(?:<[^>]*>)?\s*\(/, /['"]Allow['"]/, /['"]Not now['"]/],
        pass: "A dialog asks first, with Allow and Not now.",
        fail: "Use showDialog with an AlertDialog that has \"Allow\" and \"Not now\" buttons.",
      },
      rn: {
        all: [/Alert\.alert\s*\(/, /['"]Allow['"]/, /['"]Not now['"]/],
        pass: "An alert asks first, with Allow and Not now.",
        fail: "Call Alert.alert(...) with a \"Not now\" button and an \"Allow\" button.",
      },
    },
    {
      ios: {
        all: [/"Allow"[\s\S]{0,150}?upload\s*\(/, /\bif\s+[^{\n]*consent/i],
        pass: "The upload runs from Allow, or when the user already said yes.",
        fail: "Check the saved choice before uploading, and call upload from the Allow button.",
      },
      android: {
        any: [/upload\s*\(\s*photo\s*\)[\s\S]{0,150}?"Allow"/, /"Allow"[\s\S]{0,150}?upload\s*\(/],
        all: [/\bif\s*\(\s*(?!showConsent\b)[^)\n]*consent/i],
        pass: "The upload runs from Allow, or when the user already said yes.",
        fail: "Check the saved choice before uploading, and call upload from the Allow button.",
      },
      flutter: {
        all: [/['"]Allow['"]/, /\bif\s*\([^)\n]*(?:consent|allow|\bok\b)/i],
        pass: "The upload only happens when the user has allowed it.",
        fail: "After the dialog, check the answer (and the saved choice) with if (...) before uploading.",
      },
      rn: {
        all: [/['"]Allow['"][\s\S]{0,200}?upload\s*\(/, /\bif\s*\([^)\n]*(?:consent|allow|yes)/i],
        pass: "The upload runs from Allow, or when the user already said yes.",
        fail: "Check the saved choice with if (...) before uploading, and call upload from Allow's onPress.",
      },
    },
    {
      ios: {
        any: [/@AppStorage\s*\(/, /UserDefaults\.standard\.set\s*\(/],
        pass: "The choice is saved on the phone.",
        fail: "Save the choice with @AppStorage(\"photoConsent\") (or UserDefaults).",
      },
      android: {
        any: [/putBoolean\s*\(/, /dataStore\.edit|DataStore/],
        pass: "The choice is saved on the phone.",
        fail: "Save the yes in prefs with putBoolean(\"photoConsent\", true).",
      },
      flutter: {
        all: [/setBool\s*\(/],
        pass: "The choice is saved on the phone.",
        fail: "Save the yes with prefs.setBool('photoConsent', true).",
      },
      rn: {
        all: [/AsyncStorage\.setItem\s*\(/],
        pass: "The choice is saved on the phone.",
        fail: "Save the yes with AsyncStorage.setItem('photoConsent', 'yes').",
      },
    },
  ],
};

/* ===================================================================== */
/* 17 · Show the last tip when offline                                   */
/* ===================================================================== */

const offlineLastTip: DailyChallenge = {
  id: "offline-last-tip",
  title: "Show the last tip when offline",
  minutes: 10,
  topic: "Offline",
  task: "The daily AI tip screen is empty when the phone has no internet. Save each tip after it loads, and when loading fails, show the saved tip with a small note: \"Offline: showing your last saved tip\".",
  checks: [
    "Each new tip is saved on the phone",
    "When loading fails, the saved tip is shown",
    "A small note tells the user they are offline",
  ],
  hint: "Save in the success part, read in the failure part. A simple key-value store (like \"lastTip\") is enough for one short text.",
  starter: {
    ios: code`
      import SwiftUI

      struct TipView: View {
          @State private var tip = ""
          @State private var isOffline = false
          // TODO: keep the last tip, for example with @AppStorage("lastTip")

          var body: some View {
              VStack(spacing: 8) {
                  // TODO: if isOffline, show a small note: "Offline: showing your last saved tip"
                  Text(tip)
              }
              .padding()
              .task { await load() }
          }

          func load() async {
              do {
                  tip = try await fetchDailyTip()
                  // TODO: save the new tip
              } catch {
                  // TODO: show the saved tip and set isOffline to true
                  tip = ""
              }
          }
      }
    `,
    android: code`
      class TipViewModel(private val prefs: SharedPreferences) : ViewModel() {
          var tip by mutableStateOf("")
              private set
          var isOffline by mutableStateOf(false)
              private set

          fun load() = viewModelScope.launch {
              try {
                  tip = fetchDailyTip()
                  // TODO: save it: prefs.edit().putString("lastTip", tip).apply()
              } catch (e: IOException) {
                  // TODO: show the saved tip and set isOffline to true
                  tip = ""
              }
          }
      }

      @Composable
      fun TipScreen(vm: TipViewModel) {
          Column(Modifier.padding(16.dp)) {
              // TODO: if vm.isOffline, show a small note: "Offline: showing your last saved tip"
              Text(vm.tip)
          }
      }
    `,
    flutter: code`
      class _TipScreenState extends State<TipScreen> {
        String _tip = '';
        bool _offline = false;

        Future<void> _load() async {
          final prefs = await SharedPreferences.getInstance();
          try {
            final tip = await fetchDailyTip();
            setState(() => _tip = tip);
            // TODO: save it with prefs.setString('lastTip', tip)
          } catch (_) {
            // TODO: show the saved tip and set _offline to true
            setState(() => _tip = '');
          }
        }

        @override
        Widget build(BuildContext context) {
          return Column(children: [
            // TODO: if _offline, show a small note: 'Offline: showing your last saved tip'
            Text(_tip),
          ]);
        }
      }
    `,
    rn: code`
      import AsyncStorage from '@react-native-async-storage/async-storage';
      import { useEffect, useState } from 'react';
      import { Text, View } from 'react-native';

      export function TipScreen() {
        const [tip, setTip] = useState('');
        const [offline, setOffline] = useState(false);

        useEffect(() => {
          (async () => {
            try {
              const t = await fetchDailyTip();
              setTip(t);
              // TODO: save it with AsyncStorage.setItem('lastTip', t)
            } catch {
              // TODO: show the saved tip and set offline to true
              setTip('');
            }
          })();
        }, []);

        return (
          <View style={{ padding: 16, gap: 8 }}>
            {/* TODO: if offline, show a small note: "Offline: showing your last saved tip" */}
            <Text>{tip}</Text>
          </View>
        );
      }
    `,
  },
  rules: [
    {
      ios: {
        any: [/@AppStorage\s*\([\s\S]*\blastTip\s*=\s*tip\b/, /UserDefaults\.standard\.set\(\s*tip\b/],
        pass: "Each new tip is saved on the phone.",
        fail: "After loading, save the tip (for example in an @AppStorage(\"lastTip\") property).",
      },
      android: {
        any: [/putString\s*\(\s*"\w+"\s*,\s*tip\b/, /edit\s*\{[^}]*\btip\b/],
        pass: "Each new tip is saved on the phone.",
        fail: "After loading, save the tip with prefs.edit().putString(\"lastTip\", tip).apply().",
      },
      flutter: {
        all: [/setString\s*\(\s*['"]\w+['"]\s*,/],
        pass: "Each new tip is saved on the phone.",
        fail: "After loading, save the tip with prefs.setString('lastTip', tip).",
      },
      rn: {
        all: [/AsyncStorage\.setItem\s*\(/],
        pass: "Each new tip is saved on the phone.",
        fail: "After loading, save the tip with AsyncStorage.setItem('lastTip', t).",
      },
    },
    {
      ios: {
        test: (c) => /\btip\s*=\s*(?:lastTip|UserDefaults)/.test(after(c, /\bcatch\b/)),
        pass: "When loading fails, the saved tip is shown.",
        fail: "In the catch part, set tip to the saved tip instead of an empty string.",
      },
      android: {
        test: (c) => /\btip\s*=\s*prefs\.getString\s*\(/.test(after(c, /\bcatch\b/)),
        pass: "When loading fails, the saved tip is shown.",
        fail: "In the catch part, set tip from prefs.getString(\"lastTip\", …) instead of an empty string.",
      },
      flutter: {
        test: (c) => /getString\s*\(/.test(after(c, /\bcatch\b|\bon\s+\w+\s*(?:catch)?/)),
        pass: "When loading fails, the saved tip is shown.",
        fail: "In the catch part, set _tip from prefs.getString('lastTip') instead of an empty string.",
      },
      rn: {
        test: (c) => /AsyncStorage\.getItem\s*\(/.test(after(c, /\bcatch\b/)),
        pass: "When loading fails, the saved tip is shown.",
        fail: "In the catch part, read the saved tip with AsyncStorage.getItem('lastTip') and show it.",
      },
    },
    {
      ios: {
        all: [/"[^"\n]*[Oo]ffline[^"\n]*"/, /\bisOffline\s*=\s*true/],
        any: [/if\s+isOffline\b/, /isOffline\s*\?/],
        pass: "An offline note shows when the saved tip is used.",
        fail: "Set isOffline = true in catch, and show a short offline note inside if isOffline { }.",
      },
      android: {
        all: [/"[^"\n]*[Oo]ffline[^"\n]*"/, /\bisOffline\s*=\s*true/],
        any: [/if\s*\(\s*(?:vm\.)?isOffline\s*\)/],
        pass: "An offline note shows when the saved tip is used.",
        fail: "Set isOffline = true in catch, and show a short offline note inside if (vm.isOffline) { }.",
      },
      flutter: {
        all: [/['"][^'"\n]*[Oo]ffline[^'"\n]*['"]/, /\b_offline\s*=\s*true/],
        any: [/if\s*\(\s*_offline\s*\)/, /_offline\s*\?/],
        pass: "An offline note shows when the saved tip is used.",
        fail: "Set _offline = true in catch, and add if (_offline) Text('…offline note…') to the column.",
      },
      rn: {
        all: [/setOffline\(\s*true\s*\)/, /Offline/],
        any: [/\boffline\s*&&/, /\boffline\s*\?/],
        pass: "An offline note shows when the saved tip is used.",
        fail: "Call setOffline(true) in catch, and show {offline && <Text>…</Text>} with a short offline note.",
      },
    },
  ],
};

/* ===================================================================== */
/* The bank                                                              */
/* ===================================================================== */

export const DAILY_CHALLENGES: DailyChallenge[] = [
  frozenChat,
  blankMessage,
  noKeyInApp,
  emptyState,
  friendlyErrors,
  sendButtonA11y,
  safeJson,
  onDeviceOrCloud,
  firstTests,
  darkModeColors,
  thinkingIndicator,
  hidePersonalInfo,
  stableListIds,
  retryRules,
  clearPrompt,
  askBeforeUpload,
  offlineLastTip,
];

const START_DAY = Date.UTC(2026, 0, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

/** Local date key "YYYY-MM-DD" → the challenge for that day (same for everyone, changes at local midnight). */
export function challengeForDay(day: string): DailyChallenge {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!m) return DAILY_CHALLENGES[0];
  const days = Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - START_DAY) / DAY_MS);
  if (!Number.isFinite(days)) return DAILY_CHALLENGES[0];
  const n = DAILY_CHALLENGES.length;
  return DAILY_CHALLENGES[((days % n) + n) % n];
}

export function challengeById(id: string): DailyChallenge | undefined {
  return DAILY_CHALLENGES.find((c) => c.id === id);
}
