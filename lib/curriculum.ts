// The course: 4 modules (matching the 4 phases of buildPlan) with 3 lessons each.
// Every lesson has reading, an optional code example, a hands-on code lab and a short quiz.
// Code is shown per platform: iOS (SwiftUI), Android (Jetpack Compose), Flutter (Dart), React Native (Expo + TypeScript).

import { buildPlan, PLATFORMS, type Platform, type Profile } from "./profile";

export type Section = { heading?: string; paragraphs?: string[]; bullets?: string[] };
export type Question = { q: string; options: string[]; answer: number; why: string };
export type Lab = { task: string; starter: Record<Platform, string>; hint: string; checks: string[] };

export type Lesson = {
  id: string;
  module: number;
  title: string;
  minutes: number;
  summary: string;
  sections: Section[];
  /** A short note only for one platform, shown under the reading. */
  tips?: Partial<Record<Platform, string>>;
  code?: Record<Platform, string>;
  lab: Lab;
  quiz: Question[];
};

export type Module = { n: number; title: string; blurb: string; lessons: Lesson[] };

/** Editor names, so we can tell learners where to run their code. */
export const EDITORS: Record<Platform, string> = {
  ios: "Xcode",
  android: "Android Studio",
  flutter: "VS Code or Android Studio (with Flutter)",
  rn: "VS Code with Expo",
};

// Tag for code snippets: keeps backslashes as written (Swift "\(x)", regex "\d"),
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

// ---------------------------------------------------------------------------
// Module 1 · Foundations
// ---------------------------------------------------------------------------

const l11: Lesson = {
  id: "1-1",
  module: 1,
  title: "Your first screen and layout",
  minutes: 15,
  summary: "Build a screen from small pieces: text, images, buttons, stacked in rows and columns.",
  sections: [
    {
      heading: "Screens are made of small pieces",
      paragraphs: [
        "All four modern mobile toolkits are declarative. You don't draw the screen step by step. You describe what it should look like, and the framework draws it for you.",
        "Each piece is a small building block. In SwiftUI it is a View, in Jetpack Compose a composable function, in Flutter a Widget, and in React Native a component. You put small pieces inside bigger pieces until you have a whole screen.",
      ],
    },
    {
      heading: "Rows, columns and layers",
      paragraphs: ["Almost every layout is made with three containers:"],
      bullets: [
        "Vertical (top to bottom): VStack in SwiftUI, Column in Compose and Flutter, a View in React Native (it is vertical by default).",
        "Horizontal (left to right): HStack, Row, Row, and a View with flexDirection: 'row'.",
        "Layers (on top of each other): ZStack, Box, Stack, and position: 'absolute' in React Native.",
      ],
    },
    {
      heading: "Spacing, padding and size",
      paragraphs: [
        "Padding is empty space inside a piece, around its content. Spacing is the gap between pieces in a row or column. Use them instead of empty pieces to push things apart.",
        "Use the toolkit's units, not pixels: points on iOS, dp on Android, logical pixels in Flutter and React Native. They look the same size on small and big screens.",
      ],
    },
    {
      heading: "Preview while you work",
      paragraphs: [
        "Every toolkit can show your screen without running the whole app: #Preview in Xcode, @Preview in Android Studio, hot reload in Flutter, and Fast Refresh in Expo. Change one thing, look, repeat. Small steps make mistakes easy to find.",
      ],
    },
    {
      heading: "Make it readable for everyone",
      bullets: [
        "Use the system text styles (title, body, caption) so text grows when the user picks a bigger font.",
        "Give icons and images a short description for screen readers, or mark them as decoration.",
        "Make buttons at least 44 points (iOS) or 48 dp (Android) tall so they are easy to tap.",
      ],
    },
  ],
  tips: {
    ios: "In SwiftUI, modifiers run in order: .padding().background() puts the colour around the padding, but .background().padding() does not.",
    android: "Android Studio adds missing imports for you: put the cursor on a red name and press Alt+Enter (Option+Enter on Mac).",
    flutter: "Add const before widgets that never change (const Text('Hi')). Flutter can then skip rebuilding them.",
    rn: "In React Native every View is a flexbox, but the default direction is column (top to bottom), not row like on the web.",
  },
  code: {
    ios: code`
      import SwiftUI

      struct ProfileCard: View {
          var body: some View {
              VStack(alignment: .leading, spacing: 8) {
                  HStack(spacing: 12) {
                      Image(systemName: "person.crop.circle.fill")
                          .font(.system(size: 44))
                          .foregroundStyle(.blue)
                          .accessibilityHidden(true)
                      VStack(alignment: .leading) {
                          Text("Sokha").font(.headline)
                          Text("Learning SwiftUI").foregroundStyle(.secondary)
                      }
                  }
                  Text("Goal: ship my first AI app this year.")
                      .font(.subheadline)
              }
              .padding()
              .frame(maxWidth: .infinity, alignment: .leading)
              .background(.gray.opacity(0.12), in: RoundedRectangle(cornerRadius: 16))
              .padding()
          }
      }

      #Preview {
          ProfileCard()
      }
    `,
    android: code`
      @Composable
      fun ProfileCard() {
          Card(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
              Column(
                  modifier = Modifier.padding(16.dp),
                  verticalArrangement = Arrangement.spacedBy(8.dp),
              ) {
                  Row(
                      verticalAlignment = Alignment.CenterVertically,
                      horizontalArrangement = Arrangement.spacedBy(12.dp),
                  ) {
                      Icon(
                          Icons.Filled.AccountCircle,
                          contentDescription = null, // decoration only
                          modifier = Modifier.size(44.dp),
                          tint = MaterialTheme.colorScheme.primary,
                      )
                      Column {
                          Text("Sokha", style = MaterialTheme.typography.titleMedium)
                          Text("Learning Jetpack Compose", color = MaterialTheme.colorScheme.onSurfaceVariant)
                      }
                  }
                  Text("Goal: ship my first AI app this year.", style = MaterialTheme.typography.bodyMedium)
              }
          }
      }

      @Preview(showBackground = true)
      @Composable
      fun ProfileCardPreview() {
          ProfileCard()
      }
    `,
    flutter: code`
      import 'package:flutter/material.dart';

      class ProfileCard extends StatelessWidget {
        const ProfileCard({super.key});

        @override
        Widget build(BuildContext context) {
          final theme = Theme.of(context);
          return Card(
            margin: const EdgeInsets.all(16),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.account_circle, size: 44, color: theme.colorScheme.primary),
                      const SizedBox(width: 12),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Sokha', style: theme.textTheme.titleMedium),
                          Text('Learning Flutter', style: TextStyle(color: theme.colorScheme.onSurfaceVariant)),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  const Text('Goal: ship my first AI app this year.'),
                ],
              ),
            ),
          );
        }
      }
    `,
    rn: code`
      import { StyleSheet, Text, View } from 'react-native';
      import { Ionicons } from '@expo/vector-icons';

      export function ProfileCard() {
        return (
          <View style={styles.card}>
            <View style={styles.row}>
              <Ionicons name="person-circle" size={44} color="#005eb8" accessible={false} />
              <View>
                <Text style={styles.name}>Sokha</Text>
                <Text style={styles.muted}>Learning React Native</Text>
              </View>
            </View>
            <Text>Goal: ship my first AI app this year.</Text>
          </View>
        );
      }

      const styles = StyleSheet.create({
        card: { margin: 16, padding: 16, gap: 8, borderRadius: 16, backgroundColor: '#f2f2f2' },
        row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
        name: { fontSize: 17, fontWeight: '600' },
        muted: { color: '#666' },
      });
    `,
  },
  lab: {
    task: "Build a welcome screen for your future AI app: a big bold title \"AppMind\", a grey subtitle \"Learn mobile + AI\", and a \"Get started\" button, stacked top to bottom with 12 points of space between them and padding around the edges.",
    starter: {
      ios: code`
        import SwiftUI

        struct WelcomeView: View {
            var body: some View {
                // TODO: Put the pieces in a VStack with spacing 12
                // TODO: Title "AppMind" in .largeTitle and bold
                // TODO: Subtitle "Learn mobile + AI" in .secondary colour
                // TODO: Button "Get started" with .buttonStyle(.borderedProminent)
                // TODO: Add .padding() around everything
                Text("Hello")
            }
        }

        #Preview {
            WelcomeView()
        }
      `,
      android: code`
        @Composable
        fun WelcomeScreen() {
            // TODO: Use a Column with Modifier.padding(24.dp)
            //       and verticalArrangement = Arrangement.spacedBy(12.dp)
            // TODO: Title "AppMind" with MaterialTheme.typography.headlineLarge, FontWeight.Bold
            // TODO: Subtitle "Learn mobile + AI" with colorScheme.onSurfaceVariant
            // TODO: Button(onClick = { }) { Text("Get started") }
            Text("Hello")
        }

        @Preview(showBackground = true)
        @Composable
        fun WelcomeScreenPreview() {
            WelcomeScreen()
        }
      `,
      flutter: code`
        import 'package:flutter/material.dart';

        class WelcomeScreen extends StatelessWidget {
          const WelcomeScreen({super.key});

          @override
          Widget build(BuildContext context) {
            // TODO: Wrap in Padding(padding: EdgeInsets.all(24))
            // TODO: Column with crossAxisAlignment.start
            // TODO: Title "AppMind" (textTheme.headlineLarge, bold)
            // TODO: SizedBox(height: 12) between pieces
            // TODO: Subtitle "Learn mobile + AI" in a grey colour
            // TODO: FilledButton(onPressed: () {}, child: Text('Get started'))
            return const Text('Hello');
          }
        }
      `,
      rn: code`
        import { Pressable, StyleSheet, Text, View } from 'react-native';

        export default function WelcomeScreen() {
          // TODO: A View with padding 24 and gap 12
          // TODO: Title "AppMind" (fontSize 34, fontWeight 'bold')
          // TODO: Subtitle "Learn mobile + AI" (grey)
          // TODO: A Pressable button "Get started" with accessibilityRole="button"
          return <Text>Hello</Text>;
        }

        const styles = StyleSheet.create({
          // TODO: add your styles here
        });
      `,
    },
    hint: "Start with the container (VStack / Column / View), then add the three pieces inside it one at a time. Check the preview after each one. Spacing goes on the container; padding goes around the outside.",
    checks: [
      "Title, subtitle and button appear top to bottom",
      "There is even space between the pieces and padding around the edges",
      "The title uses a large bold system text style (not a fixed pixel size)",
      "The button is big enough to tap easily and has a clear label",
    ],
  },
  quiz: [
    {
      q: "What does \"declarative UI\" mean?",
      options: [
        "You describe what the screen should look like and the framework draws it",
        "You draw every pixel yourself in a loop",
        "You design the screen in a separate image file",
        "The UI is written in XML only",
      ],
      answer: 0,
      why: "SwiftUI, Compose, Flutter and React Native are all declarative: you describe the result, and the framework works out how to draw and update it.",
    },
    {
      q: "You want an icon on the left and two lines of text on the right. Which container holds the icon and the text block?",
      options: ["A vertical stack (Column / VStack)", "A horizontal stack (Row / HStack)", "A layer stack (ZStack / Box / Stack)", "A list"],
      answer: 1,
      why: "Things placed side by side, left to right, go in a horizontal container. The two lines of text inside it go in a vertical one.",
    },
    {
      q: "Why use system text styles like \"title\" or \"body\" instead of a fixed size?",
      options: [
        "They load faster",
        "They grow when the user picks a bigger text size in settings",
        "They are required by the App Store",
        "They use less memory",
      ],
      answer: 1,
      why: "System styles follow Dynamic Type (iOS) and font scale (Android), so people who need bigger text can still read your app.",
    },
  ],
};

const l12: Lesson = {
  id: "1-2",
  module: 1,
  title: "State and user input",
  minutes: 20,
  summary: "Make the screen react: store values in state, read text fields and buttons, and let the UI update itself.",
  sections: [
    {
      heading: "What is state?",
      paragraphs: [
        "State is any value that can change while the app is open: what the user typed, whether a sheet is open, the reply from the AI. When state changes, the framework draws the screen again with the new value.",
        "The big idea: the screen is a picture of your state. You never change a label directly. You change the state, and the label follows.",
      ],
    },
    {
      heading: "How each platform stores state",
      bullets: [
        "SwiftUI: @State private var text = \"\" inside a View. For shared data, use an @Observable class.",
        "Compose: var text by rememberSaveable { mutableStateOf(\"\") }. For screen data, use a ViewModel.",
        "Flutter: a StatefulWidget with a field, changed inside setState(() { ... }). For shared data, use a package like Riverpod or Provider.",
        "React Native: const [text, setText] = useState(''). Always change it with setText, never text = ...",
      ],
    },
    {
      heading: "Reading user input",
      paragraphs: [
        "A text field shows the state and sends changes back. In SwiftUI you pass a binding ($text). In Compose you pass value and onValueChange. In Flutter you use onChanged (or a TextEditingController). In React Native you pass value and onChangeText.",
        "Buttons run a small function when tapped. Keep that function short: update state, or call another function that does the work.",
      ],
    },
    {
      heading: "Derived values: compute, don't store",
      paragraphs: [
        "If a value can be worked out from other state, compute it instead of storing it twice. For example, \"can I press Send?\" is simply: the text is not empty and not too long. Storing it separately means it can get out of sync.",
      ],
      bullets: [
        "Good: let canSend = !text.trimmed.isEmpty && text.count <= 200",
        "Risky: a separate canSend variable you must remember to update every time",
      ],
    },
  ],
  tips: {
    ios: "Mark @State as private. It belongs to this view only; pass it to child views with a binding ($value).",
    android: "rememberSaveable keeps the value when the phone rotates; plain remember forgets it.",
    flutter: "Only call setState for values that change what is drawn. It rebuilds the widget's build method.",
    rn: "When the new value depends on the old one, use the function form: setCount(c => c + 1).",
  },
  code: {
    ios: code`
      import SwiftUI

      struct GreetingView: View {
          @State private var name = ""
          @State private var taps = 0

          var body: some View {
              VStack(spacing: 16) {
                  TextField("Your name", text: $name)
                      .textFieldStyle(.roundedBorder)
                  Text(name.isEmpty ? "Hello!" : "Hello, \(name)!")
                      .font(.title2)
                  Button("Tapped \(taps) times") { taps += 1 }
                      .buttonStyle(.borderedProminent)
              }
              .padding()
          }
      }
    `,
    android: code`
      @Composable
      fun GreetingScreen() {
          var name by rememberSaveable { mutableStateOf("") }
          var taps by rememberSaveable { mutableIntStateOf(0) }

          Column(
              modifier = Modifier.padding(16.dp),
              verticalArrangement = Arrangement.spacedBy(16.dp),
          ) {
              OutlinedTextField(
                  value = name,
                  onValueChange = { name = it },
                  label = { Text("Your name") },
              )
              Text(
                  if (name.isEmpty()) "Hello!" else "Hello, $name!",
                  style = MaterialTheme.typography.titleLarge,
              )
              Button(onClick = { taps++ }) { Text("Tapped $taps times") }
          }
      }
    `,
    flutter: code`
      class GreetingScreen extends StatefulWidget {
        const GreetingScreen({super.key});

        @override
        State<GreetingScreen> createState() => _GreetingScreenState();
      }

      class _GreetingScreenState extends State<GreetingScreen> {
        String _name = '';
        int _taps = 0;

        @override
        Widget build(BuildContext context) {
          return Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                TextField(
                  decoration: const InputDecoration(labelText: 'Your name'),
                  onChanged: (value) => setState(() => _name = value),
                ),
                const SizedBox(height: 16),
                Text(
                  _name.isEmpty ? 'Hello!' : 'Hello, $_name!',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => setState(() => _taps++),
                  child: Text('Tapped $_taps times'),
                ),
              ],
            ),
          );
        }
      }
    `,
    rn: code`
      import { useState } from 'react';
      import { Button, Text, TextInput, View } from 'react-native';

      export function GreetingScreen() {
        const [name, setName] = useState('');
        const [taps, setTaps] = useState(0);

        return (
          <View style={{ padding: 16, gap: 16 }}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              accessibilityLabel="Your name"
              style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 }}
            />
            <Text style={{ fontSize: 20 }}>{name ? \`Hello, \${name}!\` : 'Hello!'}</Text>
            <Button title={\`Tapped \${taps} times\`} onPress={() => setTaps((t) => t + 1)} />
          </View>
        );
      }
    `,
  },
  lab: {
    task: "Build the prompt box every AI app needs: a text field, a counter like \"42 / 200\", and a Send button. Send is disabled when the text is empty (spaces only counts as empty) or longer than 200 characters. When tapped, show the sent text under the box and clear the field.",
    starter: {
      ios: code`
        import SwiftUI

        struct PromptBox: View {
            @State private var text = ""
            @State private var lastSent = ""
            private let limit = 200

            // TODO: canSend is true when the trimmed text is not empty
            //       and text.count <= limit
            private var canSend: Bool { false }

            var body: some View {
                VStack(alignment: .leading, spacing: 12) {
                    TextField("Ask the AI…", text: $text, axis: .vertical)
                        .textFieldStyle(.roundedBorder)
                    // TODO: show "\(text.count) / \(limit)", red when over the limit
                    // TODO: Send button, .disabled(!canSend)
                    //       on tap: lastSent = text, then text = ""
                    // TODO: if lastSent is not empty, show "You sent: …"
                }
                .padding()
            }
        }
      `,
      android: code`
        @Composable
        fun PromptBox() {
            var text by rememberSaveable { mutableStateOf("") }
            var lastSent by rememberSaveable { mutableStateOf("") }
            val limit = 200

            // TODO: canSend = text.isNotBlank() && text.length <= limit
            val canSend = false

            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    label = { Text("Ask the AI…") },
                    modifier = Modifier.fillMaxWidth(),
                )
                // TODO: Text("\${text.length} / $limit"), error colour when over the limit
                // TODO: Button(onClick = { lastSent = text; text = "" }, enabled = canSend)
                // TODO: if (lastSent.isNotEmpty()) show "You sent: $lastSent"
            }
        }
      `,
      flutter: code`
        class PromptBox extends StatefulWidget {
          const PromptBox({super.key});

          @override
          State<PromptBox> createState() => _PromptBoxState();
        }

        class _PromptBoxState extends State<PromptBox> {
          final _controller = TextEditingController();
          String _text = '';
          String _lastSent = '';
          static const _limit = 200;

          // TODO: true when _text.trim() is not empty and _text.length <= _limit
          bool get _canSend => false;

          @override
          void dispose() {
            _controller.dispose();
            super.dispose();
          }

          @override
          Widget build(BuildContext context) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextField(
                  controller: _controller,
                  decoration: const InputDecoration(labelText: 'Ask the AI…'),
                  onChanged: (v) => setState(() => _text = v),
                ),
                // TODO: Text('\${_text.length} / $_limit'), red when over
                // TODO: FilledButton, onPressed: _canSend ? _send : null
                // TODO: show 'You sent: $_lastSent' when not empty
              ],
            );
          }

          // TODO: _send(): set _lastSent, clear _controller and _text inside setState
        }
      `,
      rn: code`
        import { useState } from 'react';
        import { Button, Text, TextInput, View } from 'react-native';

        const LIMIT = 200;

        export function PromptBox() {
          const [text, setText] = useState('');
          const [lastSent, setLastSent] = useState('');

          // TODO: true when text.trim() is not empty and text.length <= LIMIT
          const canSend = false;

          return (
            <View style={{ padding: 16, gap: 12 }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Ask the AI…"
                accessibilityLabel="Your question"
                multiline
              />
              {/* TODO: <Text>{text.length} / {LIMIT}</Text>, red when over */}
              {/* TODO: <Button title="Send" disabled={!canSend} onPress={...} /> */}
              {/* TODO: show "You sent: ..." when lastSent is not empty */}
            </View>
          );
        }
      `,
    },
    hint: "canSend is a derived value: compute it from text every time, don't store it. Trim the text before checking if it's empty, so \"   \" does not count. On send, save the text first, then clear the field.",
    checks: [
      "The counter updates on every key press",
      "Send is disabled for empty or spaces-only text",
      "Send is disabled and the counter turns red above 200 characters",
      "After Send, the field is empty and \"You sent: …\" shows the text",
    ],
  },
  quiz: [
    {
      q: "A label shows the user's name. The name changes. What should your code do?",
      options: ["Find the label and set its text", "Change the state; the label updates by itself", "Rebuild the whole app", "Restart the screen"],
      answer: 1,
      why: "In declarative UI the screen follows the state. Change the state and the framework redraws the parts that use it.",
    },
    {
      q: "Where should \"Send button enabled\" come from?",
      options: [
        "A separate stored boolean you update by hand",
        "A value computed from the current text each time",
        "A global variable",
        "The server",
      ],
      answer: 1,
      why: "It is a derived value. Computing it from the text means it can never be out of sync.",
    },
    {
      q: "In React Native, which line correctly adds 1 to a counter stored with useState?",
      options: ["count = count + 1", "count++", "setCount((c) => c + 1)", "useState(count + 1)"],
      answer: 2,
      why: "State must be changed with its setter. The function form uses the latest value, which is safest when updates happen quickly.",
    },
  ],
};

const l13: Lesson = {
  id: "1-3",
  module: 1,
  title: "Lists and navigation",
  minutes: 20,
  summary: "Show many items in a scrolling list and open a detail screen when one is tapped.",
  sections: [
    {
      heading: "Lists show data, not hand-made rows",
      paragraphs: [
        "Real apps show lists: chats, saved prompts, lessons. You don't write one row per item. You give the list your data and a small recipe for one row, and it builds the rows for you.",
        "Lazy lists only build the rows that are on screen, so a list of 10,000 items is still fast. Use List or LazyVStack in SwiftUI, LazyColumn in Compose, ListView.builder in Flutter, and FlatList in React Native.",
      ],
    },
    {
      heading: "Give every item a stable id",
      paragraphs: [
        "Each item needs a unique id that never changes (like a database id). The list uses it to know which row is which when items are added, removed or moved. Without it, rows can show the wrong data or lose their state.",
      ],
      bullets: [
        "SwiftUI: make the type Identifiable (an id property).",
        "Compose: items(list, key = { it.id }).",
        "Flutter: ListView.builder with a ValueKey(item.id) when items can move.",
        "React Native: keyExtractor={(item) => item.id}. Don't use the array index if items can change.",
      ],
    },
    {
      heading: "Navigation: a stack of screens",
      paragraphs: [
        "Most phone apps use a stack. Tapping a row pushes a new screen on top. The back button (or swipe) pops it off. The detail screen receives the item, or its id, so it knows what to show.",
      ],
      bullets: [
        "SwiftUI: NavigationStack with NavigationLink(value:) and .navigationDestination(for:).",
        "Compose: Navigation Compose with a NavHost and routes.",
        "Flutter: Navigator.push with a MaterialPageRoute (or a router package like go_router).",
        "React Native: Expo Router, where each file in the app folder is a screen.",
      ],
    },
    {
      heading: "Pass ids, not big objects",
      paragraphs: [
        "When a screen can be opened from a link or restored after the app restarts, pass a small id and load the item on the detail screen. It keeps navigation simple and works with deep links later.",
      ],
    },
  ],
  code: {
    ios: code`
      import SwiftUI

      struct Prompt: Identifiable, Hashable {
          let id = UUID()
          let title: String
          let text: String
      }

      struct PromptListView: View {
          let prompts = [
              Prompt(title: "Summarize", text: "Summarize this in 3 bullet points."),
              Prompt(title: "Translate", text: "Translate this into simple English."),
              Prompt(title: "Explain", text: "Explain this like I am new to coding."),
          ]

          var body: some View {
              NavigationStack {
                  List(prompts) { prompt in
                      NavigationLink(prompt.title, value: prompt)
                  }
                  .navigationTitle("Prompts")
                  .navigationDestination(for: Prompt.self) { prompt in
                      Text(prompt.text)
                          .padding()
                          .navigationTitle(prompt.title)
                  }
              }
          }
      }
    `,
    android: code`
      data class Prompt(val id: Int, val title: String, val text: String)

      val prompts = listOf(
          Prompt(1, "Summarize", "Summarize this in 3 bullet points."),
          Prompt(2, "Translate", "Translate this into simple English."),
          Prompt(3, "Explain", "Explain this like I am new to coding."),
      )

      @Composable
      fun PromptApp() {
          val nav = rememberNavController()
          NavHost(navController = nav, startDestination = "list") {
              composable("list") {
                  LazyColumn {
                      items(prompts, key = { it.id }) { prompt ->
                          ListItem(
                              headlineContent = { Text(prompt.title) },
                              modifier = Modifier.clickable { nav.navigate("detail/\${prompt.id}") },
                          )
                      }
                  }
              }
              composable("detail/{id}") { entry ->
                  val id = entry.arguments?.getString("id")?.toIntOrNull()
                  val prompt = prompts.firstOrNull { it.id == id }
                  Text(prompt?.text ?: "Not found", modifier = Modifier.padding(16.dp))
              }
          }
      }
    `,
    flutter: code`
      class Prompt {
        const Prompt(this.title, this.text);
        final String title;
        final String text;
      }

      const prompts = [
        Prompt('Summarize', 'Summarize this in 3 bullet points.'),
        Prompt('Translate', 'Translate this into simple English.'),
        Prompt('Explain', 'Explain this like I am new to coding.'),
      ];

      class PromptListScreen extends StatelessWidget {
        const PromptListScreen({super.key});

        @override
        Widget build(BuildContext context) {
          return Scaffold(
            appBar: AppBar(title: const Text('Prompts')),
            body: ListView.builder(
              itemCount: prompts.length,
              itemBuilder: (context, i) {
                final prompt = prompts[i];
                return ListTile(
                  title: Text(prompt.title),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => PromptDetailScreen(prompt: prompt)),
                  ),
                );
              },
            ),
          );
        }
      }

      class PromptDetailScreen extends StatelessWidget {
        const PromptDetailScreen({super.key, required this.prompt});
        final Prompt prompt;

        @override
        Widget build(BuildContext context) {
          return Scaffold(
            appBar: AppBar(title: Text(prompt.title)),
            body: Padding(padding: const EdgeInsets.all(16), child: Text(prompt.text)),
          );
        }
      }
    `,
    rn: code`
      // app/index.tsx  (Expo Router: each file in app/ is a screen)
      import { Link } from 'expo-router';
      import { FlatList, Pressable, Text } from 'react-native';
      import { prompts } from '../data/prompts';

      export default function PromptList() {
        return (
          <FlatList
            data={prompts}
            keyExtractor={(p) => p.id}
            renderItem={({ item }) => (
              <Link href={\`/prompt/\${item.id}\`} asChild>
                <Pressable style={{ padding: 16 }}>
                  <Text style={{ fontSize: 17 }}>{item.title}</Text>
                </Pressable>
              </Link>
            )}
          />
        );
      }

      // app/prompt/[id].tsx
      import { useLocalSearchParams } from 'expo-router';
      import { Text } from 'react-native';
      import { prompts } from '../../data/prompts';

      export default function PromptDetail() {
        const { id } = useLocalSearchParams<{ id: string }>();
        const prompt = prompts.find((p) => p.id === id);
        return <Text style={{ padding: 16 }}>{prompt?.text ?? 'Not found'}</Text>;
      }
    `,
  },
  lab: {
    task: "Make a lesson list: show the 3 lessons below in a scrolling list with their minutes. Show a check mark on lessons that are done. Tapping a row opens a detail screen with the title, minutes and a \"Start\" button.",
    starter: {
      ios: code`
        import SwiftUI

        struct LessonItem: Identifiable, Hashable {
            let id: Int
            let title: String
            let minutes: Int
            var done: Bool
        }

        let lessons = [
            LessonItem(id: 1, title: "Your first screen", minutes: 15, done: true),
            LessonItem(id: 2, title: "State and input", minutes: 20, done: false),
            LessonItem(id: 3, title: "Lists and navigation", minutes: 20, done: false),
        ]

        struct LessonListView: View {
            var body: some View {
                // TODO: NavigationStack { List(lessons) { ... } }
                // TODO: each row: title, "\(minutes) min", and a checkmark if done
                // TODO: NavigationLink(value: lesson) + .navigationDestination(for: LessonItem.self)
                Text("Lessons")
            }
        }

        struct LessonDetailView: View {
            let lesson: LessonItem
            var body: some View {
                // TODO: title, minutes and a "Start" button
                Text(lesson.title)
            }
        }
      `,
      android: code`
        data class LessonItem(val id: Int, val title: String, val minutes: Int, val done: Boolean)

        val lessons = listOf(
            LessonItem(1, "Your first screen", 15, done = true),
            LessonItem(2, "State and input", 20, done = false),
            LessonItem(3, "Lists and navigation", 20, done = false),
        )

        @Composable
        fun LessonApp() {
            val nav = rememberNavController()
            NavHost(navController = nav, startDestination = "lessons") {
                composable("lessons") {
                    // TODO: LazyColumn { items(lessons, key = { it.id }) { ... } }
                    // TODO: ListItem with title, "\${it.minutes} min",
                    //       a check icon when done, and clickable -> nav.navigate("lesson/\${it.id}")
                }
                composable("lesson/{id}") { entry ->
                    // TODO: find the lesson by id, show title, minutes and a "Start" Button
                }
            }
        }
      `,
      flutter: code`
        class LessonItem {
          const LessonItem(this.id, this.title, this.minutes, {this.done = false});
          final int id;
          final String title;
          final int minutes;
          final bool done;
        }

        const lessons = [
          LessonItem(1, 'Your first screen', 15, done: true),
          LessonItem(2, 'State and input', 20),
          LessonItem(3, 'Lists and navigation', 20),
        ];

        class LessonListScreen extends StatelessWidget {
          const LessonListScreen({super.key});

          @override
          Widget build(BuildContext context) {
            // TODO: Scaffold + AppBar('Lessons')
            // TODO: ListView.builder with a ListTile per lesson:
            //       title, subtitle '\${lesson.minutes} min', a check icon if done
            // TODO: onTap -> Navigator.push to LessonDetailScreen
            return const Placeholder();
          }
        }

        class LessonDetailScreen extends StatelessWidget {
          const LessonDetailScreen({super.key, required this.lesson});
          final LessonItem lesson;

          @override
          Widget build(BuildContext context) {
            // TODO: title, minutes and a 'Start' FilledButton
            return Text(lesson.title);
          }
        }
      `,
      rn: code`
        // data/lessons.ts
        export const lessons = [
          { id: '1', title: 'Your first screen', minutes: 15, done: true },
          { id: '2', title: 'State and input', minutes: 20, done: false },
          { id: '3', title: 'Lists and navigation', minutes: 20, done: false },
        ];

        // app/index.tsx
        import { FlatList, Text } from 'react-native';
        import { lessons } from '../data/lessons';

        export default function LessonList() {
          // TODO: FlatList with keyExtractor={(l) => l.id}
          // TODO: each row: title, "{minutes} min", and "✓" if done
          // TODO: wrap the row in <Link href={\`/lesson/\${item.id}\`} asChild>
          return <Text>Lessons</Text>;
        }

        // app/lesson/[id].tsx
        // TODO: read id with useLocalSearchParams, find the lesson,
        //       show title, minutes and a "Start" button
      `,
    },
    hint: "Build the list first and check it shows all three rows. Then add navigation. The detail screen only needs the lesson (or its id) to show its content.",
    checks: [
      "All 3 lessons show in a scrolling list with their minutes",
      "Done lessons show a check mark",
      "Each item has a stable id (not the array index)",
      "Tapping a row opens the detail screen, and back returns to the list",
    ],
  },
  quiz: [
    {
      q: "Why do list items need a stable id?",
      options: [
        "So the list can sort them alphabetically",
        "So the list knows which row is which when items change",
        "Because the App Store requires it",
        "To make the text bigger",
      ],
      answer: 1,
      why: "Ids let the list match rows to data when items are added, removed or moved, so rows don't show the wrong content.",
    },
    {
      q: "What does a \"lazy\" list do?",
      options: [
        "Loads data slowly on purpose",
        "Only builds the rows that are visible on screen",
        "Waits for the user to tap before showing anything",
        "Shows rows in random order",
      ],
      answer: 1,
      why: "Lazy lists create rows as they scroll into view, so even very long lists stay fast and use little memory.",
    },
    {
      q: "What is usually best to pass to a detail screen?",
      options: ["The item's id", "A screenshot of the row", "The whole database", "Nothing; use a global variable"],
      answer: 0,
      why: "A small id keeps navigation simple, works with deep links, and lets the detail screen load fresh data.",
    },
  ],
};

// ---------------------------------------------------------------------------
// Module 2 · Calling AI from your app
// ---------------------------------------------------------------------------

const l21: Lesson = {
  id: "2-1",
  module: 2,
  title: "Call an AI API safely through your own server",
  minutes: 25,
  summary: "Send the user's question to your own server, which calls the AI. Your secret key never goes in the app.",
  sections: [
    {
      heading: "Never put an AI key in your app",
      paragraphs: [
        "An AI provider gives you a secret API key. Whoever has the key can use your account, and you pay the bill. Anything inside an app can be pulled out: people can unpack the app file or watch its network traffic. Hiding or encrypting the key in the app does not fix this, because the app must be able to read it.",
        "So the rule is simple: the key lives only on a server you control.",
      ],
    },
    {
      heading: "The safe shape: app → your server → AI",
      bullets: [
        "The app sends the user's question to your server over HTTPS.",
        "Your server checks the user is allowed (signed in, not over their daily limit) and that the text is not too long.",
        "Your server adds the secret key (from an environment variable) and calls the AI provider.",
        "Your server sends back only what the app needs, such as the reply text.",
      ],
      paragraphs: [
        "Your server can be small: one function on a serverless platform (like Vercel, Cloudflare Workers, Firebase Cloud Functions or AWS Lambda) is enough. Putting it in the middle also lets you change AI models, add limits and log errors without shipping a new app version.",
      ],
    },
    {
      heading: "Network calls are asynchronous",
      paragraphs: [
        "A network call takes time, from half a second to many seconds. It must never block the screen. Each platform has a simple way to wait without freezing: async/await in Swift, coroutines (suspend functions) in Kotlin, Future with async/await in Dart, and Promise with async/await in TypeScript.",
      ],
    },
    {
      heading: "Every call has three outcomes",
      paragraphs: ["Design your screen for all of them from the start:"],
      bullets: [
        "Loading: show a spinner and disable the Ask button so people don't send twice.",
        "Success: show the reply.",
        "Error: show a short, friendly message and a way to try again. Never show raw error codes.",
      ],
    },
  ],
  tips: {
    ios: "URLSession's async data(for:) runs off the main thread. Update @State after the await; SwiftUI views run on the main actor, so that is safe.",
    android: "Add <uses-permission android:name=\"android.permission.INTERNET\" /> to AndroidManifest.xml, and start the call from viewModelScope.launch so it is cancelled when the screen goes away.",
    flutter: "Add the http package with: flutter pub add http. On Android, release builds also need the INTERNET permission in AndroidManifest.xml.",
    rn: "Values in EXPO_PUBLIC_ variables are bundled into the app and are NOT secret. Use them for your server URL, never for an AI key.",
  },
  code: {
    ios: code`
      struct AskRequest: Encodable { let prompt: String }
      struct AskResponse: Decodable { let reply: String }

      func askAI(_ prompt: String) async throws -> String {
          // Your own server. It holds the AI key — the app never does.
          var request = URLRequest(url: URL(string: "https://api.yourapp.com/ask")!)
          request.httpMethod = "POST"
          request.setValue("application/json", forHTTPHeaderField: "Content-Type")
          request.httpBody = try JSONEncoder().encode(AskRequest(prompt: prompt))
          request.timeoutInterval = 30

          let (data, response) = try await URLSession.shared.data(for: request)
          guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
              throw URLError(.badServerResponse)
          }
          return try JSONDecoder().decode(AskResponse.self, from: data).reply
      }
    `,
    android: code`
      private val client = OkHttpClient.Builder()
          .callTimeout(30, TimeUnit.SECONDS)
          .build()

      suspend fun askAI(prompt: String): String = withContext(Dispatchers.IO) {
          // Your own server. It holds the AI key — the app never does.
          val body = JSONObject().put("prompt", prompt).toString()
              .toRequestBody("application/json".toMediaType())
          val request = Request.Builder()
              .url("https://api.yourapp.com/ask")
              .post(body)
              .build()

          client.newCall(request).execute().use { response ->
              if (!response.isSuccessful) throw IOException("Server error \${response.code}")
              JSONObject(response.body!!.string()).getString("reply")
          }
      }
    `,
    flutter: code`
      import 'dart:convert';
      import 'package:http/http.dart' as http;

      Future<String> askAI(String prompt) async {
        // Your own server. It holds the AI key — the app never does.
        final response = await http
            .post(
              Uri.parse('https://api.yourapp.com/ask'),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({'prompt': prompt}),
            )
            .timeout(const Duration(seconds: 30));

        if (response.statusCode != 200) {
          throw Exception('Server error \${response.statusCode}');
        }
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return data['reply'] as String;
      }
    `,
    rn: code`
      export async function askAI(prompt: string): Promise<string> {
        // Your own server. It holds the AI key — the app never does.
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30_000);
        try {
          const res = await fetch('https://api.yourapp.com/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt }),
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(\`Server error \${res.status}\`);
          const data: { reply: string } = await res.json();
          return data.reply;
        } finally {
          clearTimeout(timer);
        }
      }
    `,
  },
  lab: {
    task: "Build an \"Ask AI\" screen that uses askAI(). It has a text field and an Ask button. While waiting, show a spinner and disable the button. On success, show the reply. On failure, show \"Something went wrong. Please try again.\" and keep the question so the user can retry.",
    starter: {
      ios: code`
        import SwiftUI

        // Pretend server call: waits 1 second, fails sometimes.
        func askAI(_ prompt: String) async throws -> String {
            try await Task.sleep(for: .seconds(1))
            if Bool.random() { throw URLError(.timedOut) }
            return "Here is an answer to: \(prompt)"
        }

        struct AskView: View {
            @State private var question = ""
            @State private var reply = ""
            @State private var errorText = ""
            @State private var isLoading = false

            var body: some View {
                VStack(alignment: .leading, spacing: 12) {
                    TextField("Your question", text: $question)
                        .textFieldStyle(.roundedBorder)
                    Button("Ask") {
                        Task { await ask() }
                    }
                    // TODO: disable while loading or when question is empty
                    // TODO: show ProgressView() while loading
                    // TODO: show reply, or errorText in red
                }
                .padding()
            }

            func ask() async {
                // TODO: set isLoading = true and clear old reply/error
                // TODO: do { reply = try await askAI(question) }
                //       catch { errorText = "Something went wrong. Please try again." }
                // TODO: set isLoading = false at the end (defer is handy)
            }
        }
      `,
      android: code`
        // Pretend server call: waits 1 second, fails sometimes.
        suspend fun askAI(prompt: String): String {
            delay(1000)
            if (Random.nextBoolean()) throw IOException("timeout")
            return "Here is an answer to: $prompt"
        }

        @Composable
        fun AskScreen() {
            var question by rememberSaveable { mutableStateOf("") }
            var reply by remember { mutableStateOf("") }
            var errorText by remember { mutableStateOf("") }
            var isLoading by remember { mutableStateOf(false) }
            val scope = rememberCoroutineScope()

            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(value = question, onValueChange = { question = it }, label = { Text("Your question") })
                Button(
                    onClick = {
                        scope.launch {
                            // TODO: isLoading = true, clear reply and errorText
                            // TODO: try { reply = askAI(question) }
                            //       catch (e: IOException) { errorText = "Something went wrong. Please try again." }
                            //       finally { isLoading = false }
                        }
                    },
                    // TODO: enabled only when not loading and question is not blank
                ) { Text("Ask") }
                // TODO: CircularProgressIndicator() while loading
                // TODO: show reply, or errorText in MaterialTheme.colorScheme.error
            }
        }
      `,
      flutter: code`
        import 'dart:math';

        // Pretend server call: waits 1 second, fails sometimes.
        Future<String> askAI(String prompt) async {
          await Future.delayed(const Duration(seconds: 1));
          if (Random().nextBool()) throw Exception('timeout');
          return 'Here is an answer to: $prompt';
        }

        class AskScreen extends StatefulWidget {
          const AskScreen({super.key});
          @override
          State<AskScreen> createState() => _AskScreenState();
        }

        class _AskScreenState extends State<AskScreen> {
          final _controller = TextEditingController();
          String _reply = '';
          String _error = '';
          bool _loading = false;

          Future<void> _ask() async {
            // TODO: setState: _loading = true, clear _reply and _error
            // TODO: try { final r = await askAI(_controller.text); setState(() => _reply = r); }
            //       catch (_) { setState(() => _error = 'Something went wrong. Please try again.'); }
            //       finally { if (mounted) setState(() => _loading = false); }
          }

          @override
          Widget build(BuildContext context) {
            return Column(
              children: [
                TextField(controller: _controller, decoration: const InputDecoration(labelText: 'Your question')),
                FilledButton(
                  onPressed: _ask, // TODO: null while loading
                  child: const Text('Ask'),
                ),
                // TODO: CircularProgressIndicator() while loading
                // TODO: show _reply, or _error in red
              ],
            );
          }
        }
      `,
      rn: code`
        import { useState } from 'react';
        import { ActivityIndicator, Button, Text, TextInput, View } from 'react-native';

        // Pretend server call: waits 1 second, fails sometimes.
        async function askAI(prompt: string): Promise<string> {
          await new Promise((r) => setTimeout(r, 1000));
          if (Math.random() < 0.5) throw new Error('timeout');
          return \`Here is an answer to: \${prompt}\`;
        }

        export function AskScreen() {
          const [question, setQuestion] = useState('');
          const [reply, setReply] = useState('');
          const [error, setError] = useState('');
          const [loading, setLoading] = useState(false);

          async function ask() {
            // TODO: setLoading(true), clear reply and error
            // TODO: try { setReply(await askAI(question)); }
            //       catch { setError('Something went wrong. Please try again.'); }
            //       finally { setLoading(false); }
          }

          return (
            <View style={{ padding: 16, gap: 12 }}>
              <TextInput value={question} onChangeText={setQuestion} placeholder="Your question" accessibilityLabel="Your question" />
              <Button title="Ask" onPress={ask} /* TODO: disabled while loading or empty */ />
              {/* TODO: <ActivityIndicator /> while loading */}
              {/* TODO: show reply, or error in red */}
            </View>
          );
        }
      `,
    },
    hint: "Think of three pieces of state: isLoading, reply and error. Set isLoading to true before the call and false after it, in a finally/defer block so it also happens when the call fails. Clear the old reply and error when a new question starts.",
    checks: [
      "The button is disabled while loading and when the question is empty",
      "A spinner shows while waiting",
      "Success shows the reply; failure shows a friendly message",
      "The question stays in the field after an error so the user can retry",
      "No API key appears anywhere in the app code",
    ],
  },
  quiz: [
    {
      q: "Where should your AI provider's secret key live?",
      options: [
        "In the app, encrypted",
        "In the app's settings file",
        "Only on your own server, in an environment variable",
        "In the user's keychain",
      ],
      answer: 2,
      why: "Anything shipped in an app can be extracted. Only a server you control can keep a key secret.",
    },
    {
      q: "Besides keeping the key secret, what else does your own server let you do?",
      options: [
        "Make the phone's screen brighter",
        "Limit how much each user can ask, and change AI models without an app update",
        "Skip App Store review",
        "Run the app without internet",
      ],
      answer: 1,
      why: "The server is a control point: rate limits, input checks, logging and model changes all happen there, with no new app release.",
    },
    {
      q: "What should the Ask button do while a request is loading?",
      options: ["Stay enabled so people can tap again", "Be disabled", "Disappear forever", "Restart the app"],
      answer: 1,
      why: "Disabling it prevents duplicate requests, which cost money and confuse the UI.",
    },
  ],
};

const l22: Lesson = {
  id: "2-2",
  module: 2,
  title: "Streaming AI replies into the UI",
  minutes: 25,
  summary: "Show the reply word by word as it arrives, with a Stop button, so your app feels fast.",
  sections: [
    {
      heading: "Why stream?",
      paragraphs: [
        "A long AI reply can take 10 seconds or more to finish. If you wait for all of it, the user stares at a spinner. With streaming, the AI sends small pieces of text as soon as it writes them, and you add each piece to the screen. The first words appear in about a second.",
        "The total time is the same, but the app feels much faster, and the user can stop early if the answer is going the wrong way.",
      ],
    },
    {
      heading: "How the pieces arrive",
      paragraphs: [
        "Most AI APIs stream with Server-Sent Events (SSE): one long HTTP response where each piece is a line starting with \"data: \". Your server reads the provider's stream and passes a simpler stream to the app. In this lesson our server sends lines like data: {\"text\":\"Hel\"} and ends with data: [DONE].",
      ],
    },
    {
      heading: "Updating the screen safely",
      bullets: [
        "Append each piece to a reply state variable: reply += piece.",
        "Update the UI on the main thread (SwiftUI @MainActor, Compose state from a ViewModel, Flutter setState, React state setter).",
        "Keep the latest text visible: scroll to the bottom as it grows.",
        "Show a Stop button while streaming. Stopping should keep the text that already arrived.",
      ],
    },
    {
      heading: "Clean up when you stop",
      paragraphs: [
        "If the user leaves the screen or taps Stop, cancel the request. A forgotten stream keeps the network busy, wastes battery, and on your server it keeps generating tokens you pay for. Each platform has a cancel tool: Task.cancel() in Swift, Job.cancel() in Kotlin, StreamSubscription.cancel() in Dart, and AbortController.abort() in TypeScript.",
      ],
    },
  ],
  tips: {
    ios: "URLSession.bytes(for:) gives you an async sequence of lines. Cancelling the Task that reads it stops the download too.",
    android: "Put the streaming call in a ViewModel and launch it in viewModelScope, so leaving the screen cancels it for you.",
    flutter: "Streaming works on Android and iOS with package:http's send(). Keep the StreamSubscription so you can cancel it.",
    rn: "React Native's built-in fetch can't read a response as a stream. Use fetch from 'expo/fetch' (Expo SDK 52 or newer), which can.",
  },
  code: {
    ios: code`
      struct Chunk: Decodable { let text: String }

      @MainActor @Observable
      final class ChatModel {
          var reply = ""

          func stream(_ prompt: String) async throws {
              var request = URLRequest(url: URL(string: "https://api.yourapp.com/stream")!)
              request.httpMethod = "POST"
              request.setValue("application/json", forHTTPHeaderField: "Content-Type")
              request.httpBody = try JSONEncoder().encode(["prompt": prompt])

              let (bytes, _) = try await URLSession.shared.bytes(for: request)
              for try await line in bytes.lines where line.hasPrefix("data: ") {
                  let payload = line.dropFirst(6)
                  if payload == "[DONE]" { break }
                  if let chunk = try? JSONDecoder().decode(Chunk.self, from: Data(payload.utf8)) {
                      reply += chunk.text
                  }
              }
          }
      }
    `,
    android: code`
      suspend fun streamReply(prompt: String, onText: (String) -> Unit) = withContext(Dispatchers.IO) {
          val body = JSONObject().put("prompt", prompt).toString()
              .toRequestBody("application/json".toMediaType())
          val request = Request.Builder().url("https://api.yourapp.com/stream").post(body).build()

          client.newCall(request).execute().use { response ->
              val source = response.body?.source() ?: return@use
              while (!source.exhausted()) {
                  ensureActive() // stop reading if the coroutine was cancelled
                  val line = source.readUtf8Line() ?: break
                  if (!line.startsWith("data: ")) continue
                  val payload = line.removePrefix("data: ")
                  if (payload == "[DONE]") break
                  val text = JSONObject(payload).getString("text")
                  withContext(Dispatchers.Main) { onText(text) }
              }
          }
      }

      // In your ViewModel:
      // var reply by mutableStateOf("")
      // job = viewModelScope.launch { streamReply(prompt) { reply += it } }
    `,
    flutter: code`
      import 'dart:convert';
      import 'package:http/http.dart' as http;

      Stream<String> streamReply(String prompt) async* {
        final client = http.Client();
        try {
          final request = http.Request('POST', Uri.parse('https://api.yourapp.com/stream'))
            ..headers['Content-Type'] = 'application/json'
            ..body = jsonEncode({'prompt': prompt});
          final response = await client.send(request);
          final lines = response.stream
              .transform(utf8.decoder)
              .transform(const LineSplitter());

          await for (final line in lines) {
            if (!line.startsWith('data: ')) continue;
            final payload = line.substring(6);
            if (payload == '[DONE]') break;
            yield (jsonDecode(payload) as Map<String, dynamic>)['text'] as String;
          }
        } finally {
          client.close();
        }
      }

      // In your State: _sub = streamReply(q).listen((t) => setState(() => _reply += t));
    `,
    rn: code`
      import { fetch } from 'expo/fetch';

      export async function streamReply(prompt: string, onText: (t: string) => void, signal?: AbortSignal) {
        const res = await fetch('https://api.yourapp.com/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
          signal,
        });
        if (!res.ok || !res.body) throw new Error(\`Server error \${res.status}\`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? ''; // keep a half-received line for next time
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const payload = line.slice(6);
            if (payload === '[DONE]') return;
            onText(JSON.parse(payload).text);
          }
        }
      }
    `,
  },
  lab: {
    task: "Add a Stop button to a streaming chat reply. While text is streaming, the Ask button is replaced by Stop. Tapping Stop cancels the stream, keeps the text that already arrived, and adds \" (stopped)\" at the end.",
    starter: {
      ios: code`
        import SwiftUI

        // Pretend stream: one word every 0.2 s.
        func fakeStream() -> AsyncStream<String> {
            AsyncStream { continuation in
                let task = Task {
                    for word in "Streaming makes your AI app feel fast and friendly to use".split(separator: " ") {
                        try? await Task.sleep(for: .milliseconds(200))
                        if Task.isCancelled { break }
                        continuation.yield(word + " ")
                    }
                    continuation.finish()
                }
                continuation.onTermination = { _ in task.cancel() }
            }
        }

        struct StreamView: View {
            @State private var reply = ""
            @State private var streamTask: Task<Void, Never>?

            var isStreaming: Bool { streamTask != nil }

            var body: some View {
                VStack(alignment: .leading, spacing: 12) {
                    Text(reply)
                    if isStreaming {
                        // TODO: Button("Stop") { stop() }
                    } else {
                        Button("Ask") { start() }
                    }
                }
                .padding()
            }

            func start() {
                reply = ""
                streamTask = Task {
                    for await piece in fakeStream() { reply += piece }
                    streamTask = nil
                }
            }

            func stop() {
                // TODO: cancel streamTask, set it to nil, add " (stopped)" to reply
            }
        }
      `,
      android: code`
        // Pretend stream: one word every 200 ms.
        fun fakeStream(): Flow<String> = flow {
            for (word in "Streaming makes your AI app feel fast and friendly to use".split(" ")) {
                delay(200)
                emit("$word ")
            }
        }

        class ChatViewModel : ViewModel() {
            var reply by mutableStateOf("")
                private set
            private var job: Job? = null
            var isStreaming by mutableStateOf(false)
                private set

            fun start() {
                reply = ""
                isStreaming = true
                job = viewModelScope.launch {
                    fakeStream().collect { reply += it }
                    isStreaming = false
                }
            }

            fun stop() {
                // TODO: cancel the job, set isStreaming = false, add " (stopped)" to reply
            }
        }

        @Composable
        fun StreamScreen(vm: ChatViewModel = viewModel()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(vm.reply)
                // TODO: if streaming show Button("Stop") calling vm.stop(), else Button("Ask")
                Button(onClick = { vm.start() }) { Text("Ask") }
            }
        }
      `,
      flutter: code`
        import 'dart:async';

        // Pretend stream: one word every 200 ms.
        Stream<String> fakeStream() async* {
          for (final word in 'Streaming makes your AI app feel fast and friendly to use'.split(' ')) {
            await Future.delayed(const Duration(milliseconds: 200));
            yield '$word ';
          }
        }

        class StreamScreen extends StatefulWidget {
          const StreamScreen({super.key});
          @override
          State<StreamScreen> createState() => _StreamScreenState();
        }

        class _StreamScreenState extends State<StreamScreen> {
          String _reply = '';
          StreamSubscription<String>? _sub;

          bool get _streaming => _sub != null;

          void _start() {
            setState(() => _reply = '');
            _sub = fakeStream().listen(
              (piece) => setState(() => _reply += piece),
              onDone: () => setState(() => _sub = null),
            );
          }

          void _stop() {
            // TODO: cancel _sub, set it to null, add ' (stopped)' — inside setState
          }

          @override
          void dispose() {
            _sub?.cancel();
            super.dispose();
          }

          @override
          Widget build(BuildContext context) {
            return Column(
              children: [
                Text(_reply),
                // TODO: show a 'Stop' button when _streaming, else 'Ask'
                FilledButton(onPressed: _start, child: const Text('Ask')),
              ],
            );
          }
        }
      `,
      rn: code`
        import { useRef, useState } from 'react';
        import { Button, Text, View } from 'react-native';

        // Pretend stream: one word every 200 ms. Stops when the signal aborts.
        async function fakeStream(onText: (t: string) => void, signal: AbortSignal) {
          for (const word of 'Streaming makes your AI app feel fast and friendly to use'.split(' ')) {
            await new Promise((r) => setTimeout(r, 200));
            if (signal.aborted) return;
            onText(word + ' ');
          }
        }

        export function StreamScreen() {
          const [reply, setReply] = useState('');
          const [streaming, setStreaming] = useState(false);
          const controller = useRef<AbortController | null>(null);

          async function start() {
            setReply('');
            setStreaming(true);
            controller.current = new AbortController();
            await fakeStream((t) => setReply((r) => r + t), controller.current.signal);
            setStreaming(false);
          }

          function stop() {
            // TODO: abort the controller, setStreaming(false), add ' (stopped)' to reply
          }

          return (
            <View style={{ padding: 16, gap: 12 }}>
              <Text>{reply}</Text>
              {/* TODO: show Stop while streaming, Ask otherwise */}
              <Button title="Ask" onPress={start} />
            </View>
          );
        }
      `,
    },
    hint: "Keep a handle to the running work (a Task, Job, StreamSubscription or AbortController). Stop = cancel that handle, mark streaming as finished, then append \" (stopped)\". Don't clear the reply.",
    checks: [
      "Words appear one by one while streaming",
      "Ask is replaced by Stop while streaming",
      "Stop ends the stream and keeps the text so far, with \" (stopped)\"",
      "Leaving the screen also cancels the stream",
    ],
  },
  quiz: [
    {
      q: "What is the main benefit of streaming an AI reply?",
      options: [
        "The AI writes better answers",
        "The first words appear quickly, so the app feels faster",
        "It costs nothing",
        "It works without internet",
      ],
      answer: 1,
      why: "Total time is about the same, but users see progress within a second and can stop early.",
    },
    {
      q: "The user taps Stop halfway through a reply. What should happen?",
      options: [
        "Delete everything and show an error",
        "Keep streaming in the background",
        "Cancel the request and keep the text that already arrived",
        "Restart the stream from the beginning",
      ],
      answer: 2,
      why: "Cancelling saves battery and money; keeping the partial text respects what the user already read.",
    },
    {
      q: "In React Native (Expo), how can you read a streaming response?",
      options: [
        "The default fetch already streams",
        "Use fetch from 'expo/fetch' and read res.body with a reader",
        "Use setInterval to poll",
        "Streaming is impossible in React Native",
      ],
      answer: 1,
      why: "React Native's built-in fetch gives you the whole body at the end. expo/fetch supports reading the body as a stream.",
    },
  ],
};

const l23: Lesson = {
  id: "2-3",
  module: 2,
  title: "Prompts, structured output and handling errors",
  minutes: 30,
  summary: "Write clear prompts, ask for JSON you can check, and handle time-outs, limits and cost like a pro.",
  sections: [
    {
      heading: "A good prompt is a small spec",
      paragraphs: [
        "Your server sends two kinds of text to the model. The system prompt sets the rules: who the assistant is, what it must and must not do, how long answers are, and what format to use. The user message is what the person typed.",
        "Keep the system prompt on the server, not in the app. Then you can improve it any time, and users can't simply read or change it.",
      ],
      bullets: [
        "Say the goal: \"Turn the user's notes into a to-do list.\"",
        "Say the format: \"Reply only with JSON: {\"tasks\":[{\"title\":string,\"minutes\":number}]}\"",
        "Give limits: \"At most 8 tasks. minutes is between 1 and 240.\"",
        "Give one short example of a good answer.",
      ],
    },
    {
      heading: "Structured output: ask for JSON, then check it",
      paragraphs: [
        "When the app needs data (not just text to display), ask the model for JSON. Many APIs can force JSON that matches a schema (often called structured outputs). Even then, always check it in your code: parse it, make sure the fields exist, and that values make sense.",
        "If the check fails, don't crash. Retry once, or show a friendly message. Never pass unchecked AI output into anything important.",
      ],
    },
    {
      heading: "Expect things to go wrong",
      bullets: [
        "Time-out: the model is slow. Set a limit (for example 30 seconds) and tell the user.",
        "429 Too Many Requests: you or the user hit a rate limit. Wait, then retry.",
        "500–599: the server or provider had a problem. Retry a little later.",
        "400–499 (except 429): the request itself is wrong. Retrying won't help; fix the request.",
        "Bad output: JSON doesn't parse or check. Retry once, then show a message.",
      ],
      paragraphs: [
        "Retry with backoff: wait a bit longer each time (for example 1 s, then 2 s, then 4 s), and stop after 2–3 tries.",
      ],
    },
    {
      heading: "Cost is a feature too",
      paragraphs: [
        "AI providers charge per token (pieces of words), for both the text you send and the text you get back. A chatty prompt sent a million times gets expensive.",
      ],
      bullets: [
        "Set a maximum reply length (max tokens).",
        "Send only the context you need, not the whole chat history every time.",
        "Use a smaller, cheaper model for simple jobs.",
        "Cache answers to common questions on your server.",
        "Give each user a daily limit.",
      ],
    },
  ],
  code: {
    ios: code`
      struct TaskList: Decodable {
          struct Item: Decodable {
              let title: String
              let minutes: Int
          }
          let tasks: [Item]
      }

      /// Returns nil when the AI's JSON is broken or doesn't make sense.
      func parseTasks(_ json: String) -> TaskList? {
          guard let data = json.data(using: .utf8),
                let list = try? JSONDecoder().decode(TaskList.self, from: data),
                !list.tasks.isEmpty,
                list.tasks.allSatisfy({ (1...240).contains($0.minutes) })
          else { return nil }
          return list
      }
    `,
    android: code`
      @Serializable data class TaskItem(val title: String, val minutes: Int)
      @Serializable data class TaskList(val tasks: List<TaskItem>)

      private val json = Json { ignoreUnknownKeys = true }

      /** Returns null when the AI's JSON is broken or doesn't make sense. */
      fun parseTasks(text: String): TaskList? {
          val list = runCatching { json.decodeFromString<TaskList>(text) }.getOrNull() ?: return null
          if (list.tasks.isEmpty() || list.tasks.any { it.minutes !in 1..240 }) return null
          return list
      }
    `,
    flutter: code`
      import 'dart:convert';

      class TaskItem {
        TaskItem(this.title, this.minutes);
        final String title;
        final int minutes;
      }

      /// Returns null when the AI's JSON is broken or doesn't make sense.
      List<TaskItem>? parseTasks(String text) {
        try {
          final data = jsonDecode(text) as Map<String, dynamic>;
          final tasks = (data['tasks'] as List)
              .map((t) => TaskItem(t['title'] as String, t['minutes'] as int))
              .toList();
          if (tasks.isEmpty || tasks.any((t) => t.minutes < 1 || t.minutes > 240)) return null;
          return tasks;
        } catch (_) {
          return null; // not JSON, or the wrong shape
        }
      }
    `,
    rn: code`
      import { z } from 'zod';

      const TaskList = z.object({
        tasks: z
          .array(z.object({ title: z.string().min(1), minutes: z.number().int().min(1).max(240) }))
          .min(1),
      });
      export type TaskList = z.infer<typeof TaskList>;

      /** Returns null when the AI's JSON is broken or doesn't make sense. */
      export function parseTasks(text: string): TaskList | null {
        try {
          const result = TaskList.safeParse(JSON.parse(text));
          return result.success ? result.data : null;
        } catch {
          return null; // not valid JSON
        }
      }
    `,
  },
  lab: {
    task: "Write two small functions for AI errors. friendlyMessage(error) returns a short, kind message for each kind of error. shouldRetry(error) returns true only when trying again can help: time-outs, 429, and 500–599. It returns false for other 4xx errors and for bad output after a retry.",
    starter: {
      ios: code`
        enum AIError: Error {
            case timedOut
            case server(status: Int)
            case badOutput
        }

        /// TODO: a short, friendly message for each error.
        func friendlyMessage(for error: AIError) -> String {
            switch error {
            case .timedOut:
                return "" // TODO
            case .server(let status):
                // TODO: 429 -> "Lots of questions right now…", 500...599 -> "Our AI is having a problem…"
                _ = status
                return ""
            case .badOutput:
                return "" // TODO
            }
        }

        /// TODO: true only for .timedOut, 429 and 500...599
        func shouldRetry(_ error: AIError) -> Bool {
            false
        }
      `,
      android: code`
        sealed class AIError {
            data object TimedOut : AIError()
            data class Server(val status: Int) : AIError()
            data object BadOutput : AIError()
        }

        /** TODO: a short, friendly message for each error. */
        fun friendlyMessage(error: AIError): String = when (error) {
            AIError.TimedOut -> "" // TODO
            is AIError.Server -> "" // TODO: 429 vs 500..599 vs others
            AIError.BadOutput -> "" // TODO
        }

        /** TODO: true only for TimedOut, 429 and 500..599 */
        fun shouldRetry(error: AIError): Boolean = false
      `,
      flutter: code`
        sealed class AIError {}

        class TimedOut extends AIError {}

        class ServerError extends AIError {
          ServerError(this.status);
          final int status;
        }

        class BadOutput extends AIError {}

        /// TODO: a short, friendly message for each error.
        String friendlyMessage(AIError error) => switch (error) {
              TimedOut() => '', // TODO
              ServerError(:final status) => '', // TODO: 429 vs 500..599 vs others
              BadOutput() => '', // TODO
            };

        /// TODO: true only for TimedOut, 429 and 500..599
        bool shouldRetry(AIError error) => false;
      `,
      rn: code`
        export type AIError =
          | { kind: 'timedOut' }
          | { kind: 'server'; status: number }
          | { kind: 'badOutput' };

        /** TODO: a short, friendly message for each error. */
        export function friendlyMessage(error: AIError): string {
          switch (error.kind) {
            case 'timedOut':
              return ''; // TODO
            case 'server':
              return ''; // TODO: 429 vs 500-599 vs others
            case 'badOutput':
              return ''; // TODO
          }
        }

        /** TODO: true only for timedOut, 429 and 500-599 */
        export function shouldRetry(error: AIError): boolean {
          return false;
        }
      `,
    },
    hint: "Handle the server case in order: first 429, then the 500–599 range, then everything else. Messages should say what happened in plain words and what the user can do (\"Please try again in a minute\").",
    checks: [
      "Every error kind returns a short, friendly message (no codes or technical words)",
      "429 and 500–599 have different messages",
      "shouldRetry is true for time-out, 429 and 5xx only",
      "A 400 or 401 error is not retried",
    ],
  },
  quiz: [
    {
      q: "Where should the system prompt usually live?",
      options: ["Hard-coded in the app", "On your server", "In the user's message", "In the app's store listing"],
      answer: 1,
      why: "On the server you can update it any time without an app release, and users can't easily read or change it.",
    },
    {
      q: "The model returns JSON. What should your app do before using it?",
      options: [
        "Trust it; the model said it's JSON",
        "Parse it and check fields and values; handle failure kindly",
        "Show the raw JSON to the user",
        "Save it straight to the database",
      ],
      answer: 1,
      why: "Models can return broken or surprising output. Checking it keeps bad data out of your app.",
    },
    {
      q: "Which error is worth retrying automatically?",
      options: ["400 Bad Request", "401 Unauthorized", "503 Service Unavailable", "404 Not Found"],
      answer: 2,
      why: "5xx errors are often temporary. 4xx errors (except 429) mean the request is wrong, so retrying the same request won't help.",
    },
  ],
};

// ---------------------------------------------------------------------------
// Module 3 · On-device AI and privacy
// ---------------------------------------------------------------------------

const l31: Lesson = {
  id: "3-1",
  module: 3,
  title: "On-device AI vs cloud AI",
  minutes: 25,
  summary: "Some AI can run on the phone itself. Learn when that's better than the cloud, and the tools for each platform.",
  sections: [
    {
      heading: "Two places AI can run",
      paragraphs: [
        "Cloud AI runs on big servers. It is the most capable, but every request needs internet, costs money, and sends data off the phone.",
        "On-device AI runs on the phone's own chip. Phones now have fast neural engines, so many tasks work well locally: reading text in photos, detecting faces or objects, translating, transcribing speech, and even small language models.",
      ],
    },
    {
      heading: "How to choose",
      bullets: [
        "Privacy: on-device keeps data on the phone. Best for photos, health, messages and anything personal.",
        "Offline: on-device works on a plane or with a weak signal.",
        "Speed: on-device has no network wait, great for live camera features.",
        "Cost: on-device is free per use; cloud is paid per request.",
        "Quality: cloud models are bigger and smarter for open-ended writing and reasoning.",
        "App size and battery: bundled models make your app bigger, and heavy models use battery.",
      ],
      paragraphs: [
        "Many good apps mix both: a fast on-device step first (like reading text from a receipt), then a cloud call only when needed (like explaining it), with only the necessary text sent.",
      ],
    },
    {
      heading: "Tools on each platform",
      bullets: [
        "iOS: Vision (text, faces, barcodes), Speech, Natural Language, Core ML for your own models, and Apple's Foundation Models framework for an on-device language model on Apple Intelligence devices.",
        "Android: Google ML Kit (text, barcodes, faces, translation, language ID), Gemini Nano through ML Kit's GenAI APIs on supported phones, and LiteRT (formerly TensorFlow Lite) for your own models.",
        "Flutter: google_mlkit_* plugins (text recognition, translation and more) and tflite_flutter for custom models.",
        "React Native: community packages such as @react-native-ml-kit/text-recognition, or react-native-fast-tflite. These need a development build, not Expo Go.",
      ],
    },
    {
      heading: "Always have a fallback",
      paragraphs: [
        "Not every phone supports every on-device model (older phones, low memory, some regions). Check if the feature is available first, and have a plan: use the cloud with permission, or hide the feature with a clear message.",
      ],
    },
  ],
  code: {
    ios: code`
      import Vision

      /// Reads printed text from an image, fully on the device.
      /// Call it off the main thread, e.g. in Task.detached.
      func readText(from cgImage: CGImage) throws -> String {
          let request = VNRecognizeTextRequest()
          request.recognitionLevel = .accurate
          try VNImageRequestHandler(cgImage: cgImage).perform([request])
          let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
          return lines.joined(separator: "\n")
      }
    `,
    android: code`
      // build.gradle: implementation("com.google.mlkit:text-recognition:16.0.1")
      private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

      /** Reads printed text from an image, fully on the device. */
      suspend fun readText(bitmap: Bitmap): String = suspendCancellableCoroutine { cont ->
          recognizer.process(InputImage.fromBitmap(bitmap, 0))
              .addOnSuccessListener { result -> cont.resume(result.text) }
              .addOnFailureListener { e -> cont.resumeWithException(e) }
      }
    `,
    flutter: code`
      // flutter pub add google_mlkit_text_recognition
      import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';

      /// Reads printed text from an image file, fully on the device.
      Future<String> readText(String imagePath) async {
        final recognizer = TextRecognizer(script: TextRecognitionScript.latin);
        try {
          final result = await recognizer.processImage(InputImage.fromFilePath(imagePath));
          return result.text;
        } finally {
          await recognizer.close();
        }
      }
    `,
    rn: code`
      // npx expo install @react-native-ml-kit/text-recognition
      // Needs a development build (npx expo run:ios / run:android), not Expo Go.
      import TextRecognition from '@react-native-ml-kit/text-recognition';

      /** Reads printed text from an image, fully on the device. */
      export async function readText(imageUri: string): Promise<string> {
        const result = await TextRecognition.recognize(imageUri);
        return result.text;
      }
    `,
  },
  lab: {
    task: "Write chooseEngine(request) that decides where an AI request should run. Rules: if the phone is offline, use on-device. If the text contains private data (the containsPrivateData flag), use on-device. If the task is \"chat\" or \"write\" and the user has allowed cloud AI, use cloud. Otherwise use on-device.",
    starter: {
      ios: code`
        enum Engine { case onDevice, cloud }
        enum TaskKind { case readText, translate, chat, write }

        struct AIRequest {
            let kind: TaskKind
            let isOnline: Bool
            let containsPrivateData: Bool
            let userAllowsCloud: Bool
        }

        func chooseEngine(_ request: AIRequest) -> Engine {
            // TODO 1: offline -> .onDevice
            // TODO 2: private data -> .onDevice
            // TODO 3: chat or write AND userAllowsCloud -> .cloud
            // TODO 4: everything else -> .onDevice
            return .cloud
        }
      `,
      android: code`
        enum class Engine { ON_DEVICE, CLOUD }
        enum class TaskKind { READ_TEXT, TRANSLATE, CHAT, WRITE }

        data class AIRequest(
            val kind: TaskKind,
            val isOnline: Boolean,
            val containsPrivateData: Boolean,
            val userAllowsCloud: Boolean,
        )

        fun chooseEngine(request: AIRequest): Engine {
            // TODO 1: offline -> ON_DEVICE
            // TODO 2: private data -> ON_DEVICE
            // TODO 3: CHAT or WRITE and userAllowsCloud -> CLOUD
            // TODO 4: everything else -> ON_DEVICE
            return Engine.CLOUD
        }
      `,
      flutter: code`
        enum Engine { onDevice, cloud }
        enum TaskKind { readText, translate, chat, write }

        class AIRequest {
          const AIRequest({
            required this.kind,
            required this.isOnline,
            required this.containsPrivateData,
            required this.userAllowsCloud,
          });
          final TaskKind kind;
          final bool isOnline;
          final bool containsPrivateData;
          final bool userAllowsCloud;
        }

        Engine chooseEngine(AIRequest request) {
          // TODO 1: offline -> Engine.onDevice
          // TODO 2: private data -> Engine.onDevice
          // TODO 3: chat or write AND userAllowsCloud -> Engine.cloud
          // TODO 4: everything else -> Engine.onDevice
          return Engine.cloud;
        }
      `,
      rn: code`
        export type Engine = 'onDevice' | 'cloud';
        export type TaskKind = 'readText' | 'translate' | 'chat' | 'write';

        export type AIRequest = {
          kind: TaskKind;
          isOnline: boolean;
          containsPrivateData: boolean;
          userAllowsCloud: boolean;
        };

        export function chooseEngine(request: AIRequest): Engine {
          // TODO 1: offline -> 'onDevice'
          // TODO 2: private data -> 'onDevice'
          // TODO 3: chat or write AND userAllowsCloud -> 'cloud'
          // TODO 4: everything else -> 'onDevice'
          return 'cloud';
        }
      `,
    },
    hint: "Order matters. Put the safety rules (offline, private data) first with early returns, so nothing later can send private data to the cloud by mistake. The default at the end should be the safe choice: on-device.",
    checks: [
      "Offline always gives on-device",
      "Private data always gives on-device, even for chat",
      "Chat or write go to the cloud only when the user allowed it",
      "The default (last line) is on-device",
    ],
  },
  quiz: [
    {
      q: "Which feature is the best fit for on-device AI?",
      options: [
        "Writing a long, creative story",
        "Reading text from a photo of a private medical letter",
        "Answering open questions about world news",
        "Planning a 2-week trip with many details",
      ],
      answer: 1,
      why: "Text recognition works very well on-device, and the letter is private, so keeping it on the phone is safest.",
    },
    {
      q: "What is a downside of on-device models?",
      options: [
        "They send all data to a server",
        "They cost money for every request",
        "They can make the app bigger and may not work on older phones",
        "They never work offline",
      ],
      answer: 2,
      why: "Models take space and need capable hardware. Always check availability and have a fallback.",
    },
    {
      q: "Your on-device feature is not available on a user's phone. What should you do?",
      options: [
        "Crash with an error",
        "Silently send their data to the cloud",
        "Offer a fallback (like cloud, with permission) or explain the feature isn't available",
        "Ask them to buy a new phone",
      ],
      answer: 2,
      why: "Silently switching to the cloud breaks the user's trust. Ask first, or explain clearly.",
    },
  ],
};

const l32: Lesson = {
  id: "3-2",
  module: 3,
  title: "Privacy and safety for AI features",
  minutes: 25,
  summary: "Know what data leaves the phone, ask for consent, remove private details, and add guardrails.",
  sections: [
    {
      heading: "Draw your data map",
      paragraphs: [
        "Before building, write down every piece of data your AI feature uses: what it is, where it goes (your server? which AI provider?), whether it's stored, and for how long. If you can't answer, users can't trust you, and app stores will ask you anyway.",
      ],
      bullets: [
        "Collect less: only send what the feature needs.",
        "Keep less: don't log full prompts unless you must; delete old data.",
        "Check your AI provider's data terms: do they store or train on your requests? Choose settings that don't.",
      ],
    },
    {
      heading: "Ask before sending personal data",
      paragraphs: [
        "If your app sends what users type, say or photograph to a cloud AI, tell them first in plain words and let them choose. Show this before the first use, not hidden in settings. Apple's App Review Guidelines say apps must clearly disclose when personal data is shared with third-party AI and get permission first.",
        "\"Not now\" must be a real choice: the app should keep working, with the AI feature off or on-device only.",
      ],
    },
    {
      heading: "Remove private details before sending",
      paragraphs: [
        "Redaction means replacing private details, such as emails and phone numbers, with placeholders like [email] before text leaves the phone. It is not perfect, but it greatly lowers risk. Do it on the device, before the network call.",
      ],
    },
    {
      heading: "Store secrets the right way",
      bullets: [
        "Login tokens go in secure storage: Keychain (iOS), Android Keystore / EncryptedSharedPreferences, flutter_secure_storage, expo-secure-store.",
        "Plain settings (like \"user said yes to AI\") can go in normal storage: UserDefaults, DataStore, shared_preferences, AsyncStorage.",
        "Remember: an AI provider's key never goes on the phone at all (Lesson 2.1).",
      ],
    },
    {
      heading: "Guardrails",
      bullets: [
        "Use your provider's moderation or safety tools on your server, for both input and output.",
        "Limit what the AI can do: it suggests, the user decides. Ask for confirmation before anything that sends, buys or deletes.",
        "Add a \"Report this answer\" button. Google Play requires apps that generate content with AI to let users report offensive output.",
        "Label AI answers as AI, and remind users they can be wrong, especially for health, money or legal topics.",
      ],
    },
  ],
  code: {
    ios: code`
      /// Replaces emails and phone numbers before text leaves the phone.
      func redact(_ text: String) -> String {
          let rules: [(pattern: String, label: String)] = [
              (#"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}"#, "[email]"),
              (#"\+?\d[\d\s-]{7,}\d"#, "[phone]"),
          ]
          var result = text
          for rule in rules {
              result = result.replacingOccurrences(
                  of: rule.pattern, with: rule.label,
                  options: [.regularExpression, .caseInsensitive]
              )
          }
          return result
      }
    `,
    android: code`
      private val EMAIL = Regex("[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}", RegexOption.IGNORE_CASE)
      private val PHONE = Regex("\\+?\\d[\\d\\s-]{7,}\\d")

      /** Replaces emails and phone numbers before text leaves the phone. */
      fun redact(text: String): String =
          text.replace(EMAIL, "[email]").replace(PHONE, "[phone]")
    `,
    flutter: code`
      final _email = RegExp(r'[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}', caseSensitive: false);
      final _phone = RegExp(r'\+?\d[\d\s-]{7,}\d');

      /// Replaces emails and phone numbers before text leaves the phone.
      String redact(String text) =>
          text.replaceAll(_email, '[email]').replaceAll(_phone, '[phone]');
    `,
    rn: code`
      const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
      const PHONE = /\+?\d[\d\s-]{7,}\d/g;

      /** Replaces emails and phone numbers before text leaves the phone. */
      export function redact(text: string): string {
        return text.replace(EMAIL, '[email]').replace(PHONE, '[phone]');
      }
    `,
  },
  lab: {
    task: "Build an AI consent sheet. Before the first AI request, show a short message: what is sent (\"the text you type\"), where (\"our server and our AI provider\"), and that it isn't used to train AI. Two buttons: \"Allow\" and \"Not now\". Save the choice so the sheet doesn't show again. If the user picks \"Not now\", the AI button shows \"AI is off. Turn it on in Settings.\"",
    starter: {
      ios: code`
        import SwiftUI

        struct AskWithConsent: View {
            // "unknown", "allowed" or "declined" — saved in UserDefaults
            @AppStorage("aiConsent") private var consent = "unknown"
            @State private var showSheet = false

            var body: some View {
                VStack(spacing: 12) {
                    Button("Ask AI") {
                        // TODO: if consent == "unknown" -> showSheet = true
                        //       if "allowed" -> send the request (print is fine)
                    }
                    // TODO: if consent == "declined", show "AI is off. Turn it on in Settings."
                }
                .sheet(isPresented: $showSheet) {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Use AI to answer?").font(.title2.bold())
                        // TODO: say WHAT is sent, WHERE it goes, and that it isn't used for training
                        // TODO: "Allow" -> consent = "allowed"; "Not now" -> consent = "declined"
                        //       both close the sheet
                    }
                    .padding()
                    .presentationDetents([.medium])
                }
            }
        }
      `,
      android: code`
        // Simple version with SharedPreferences. (DataStore is the modern choice for real apps.)
        @Composable
        fun AskWithConsent() {
            val context = LocalContext.current
            val prefs = remember { context.getSharedPreferences("settings", Context.MODE_PRIVATE) }
            // "unknown", "allowed" or "declined"
            var consent by remember { mutableStateOf(prefs.getString("aiConsent", "unknown")!!) }
            var showDialog by remember { mutableStateOf(false) }

            fun save(value: String) {
                consent = value
                prefs.edit().putString("aiConsent", value).apply()
            }

            Column(Modifier.padding(16.dp)) {
                Button(onClick = {
                    // TODO: unknown -> showDialog = true; allowed -> send the request
                }) { Text("Ask AI") }
                // TODO: if declined, show "AI is off. Turn it on in Settings."
            }

            if (showDialog) {
                AlertDialog(
                    onDismissRequest = { showDialog = false },
                    title = { Text("Use AI to answer?") },
                    text = { Text("TODO: what is sent, where it goes, not used for training") },
                    confirmButton = { /* TODO: TextButton "Allow" -> save("allowed") */ },
                    dismissButton = { /* TODO: TextButton "Not now" -> save("declined") */ },
                )
            }
        }
      `,
      flutter: code`
        // flutter pub add shared_preferences
        import 'package:shared_preferences/shared_preferences.dart';

        Future<String> loadConsent() async =>
            (await SharedPreferences.getInstance()).getString('aiConsent') ?? 'unknown';

        Future<void> saveConsent(String value) async =>
            (await SharedPreferences.getInstance()).setString('aiConsent', value);

        Future<void> onAskPressed(BuildContext context) async {
          final consent = await loadConsent();
          if (!context.mounted) return;
          if (consent == 'unknown') {
            final allowed = await showModalBottomSheet<bool>(
              context: context,
              builder: (context) => Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Use AI to answer?', style: Theme.of(context).textTheme.titleLarge),
                    // TODO: what is sent, where it goes, not used for training
                    // TODO: 'Allow' -> Navigator.pop(context, true)
                    //       'Not now' -> Navigator.pop(context, false)
                  ],
                ),
              ),
            );
            // TODO: saveConsent(allowed == true ? 'allowed' : 'declined')
          }
          // TODO: if allowed -> send; if declined -> show 'AI is off. Turn it on in Settings.'
        }
      `,
      rn: code`
        // npx expo install @react-native-async-storage/async-storage
        import AsyncStorage from '@react-native-async-storage/async-storage';
        import { useEffect, useState } from 'react';
        import { Button, Modal, Text, View } from 'react-native';

        type Consent = 'unknown' | 'allowed' | 'declined';

        export function AskWithConsent() {
          const [consent, setConsent] = useState<Consent>('unknown');
          const [showSheet, setShowSheet] = useState(false);

          useEffect(() => {
            AsyncStorage.getItem('aiConsent').then((v) => v && setConsent(v as Consent));
          }, []);

          async function save(value: Consent) {
            setConsent(value);
            setShowSheet(false);
            await AsyncStorage.setItem('aiConsent', value);
          }

          return (
            <View style={{ padding: 16, gap: 12 }}>
              <Button
                title="Ask AI"
                onPress={() => {
                  // TODO: unknown -> setShowSheet(true); allowed -> send the request
                }}
              />
              {/* TODO: if declined show "AI is off. Turn it on in Settings." */}
              <Modal visible={showSheet} animationType="slide" transparent>
                <View style={{ marginTop: 'auto', padding: 24, backgroundColor: 'white', gap: 12 }}>
                  <Text style={{ fontSize: 22, fontWeight: 'bold' }}>Use AI to answer?</Text>
                  {/* TODO: what is sent, where it goes, not used for training */}
                  {/* TODO: "Allow" -> save('allowed'), "Not now" -> save('declined') */}
                </View>
              </Modal>
            </View>
          );
        }
      `,
    },
    hint: "Use three values, not two: unknown, allowed and declined. Only \"unknown\" shows the sheet. Write the message for a busy person: three short sentences, no legal words.",
    checks: [
      "The sheet shows before the first AI request only",
      "It says what is sent, where it goes, and that it isn't used for training",
      "\"Allow\" and \"Not now\" are equally easy to tap",
      "The choice is saved and survives closing the app",
      "\"Not now\" keeps the app working with AI off",
    ],
  },
  quiz: [
    {
      q: "When should you ask for consent to send a user's text to a cloud AI?",
      options: [
        "Never; it's in the privacy policy",
        "Before the first time the data is sent, in plain words",
        "After a week of use",
        "Only if the user complains",
      ],
      answer: 1,
      why: "People should know and agree before their data leaves the phone. App stores expect this too.",
    },
    {
      q: "What does redaction do?",
      options: [
        "Encrypts the whole message",
        "Replaces private details like emails with placeholders before sending",
        "Deletes the user's account",
        "Makes the AI reply shorter",
      ],
      answer: 1,
      why: "Removing details the AI doesn't need lowers the risk if data is stored or leaked.",
    },
    {
      q: "Your AI can draft and send emails for the user. What is the safest design?",
      options: [
        "Send automatically to save time",
        "Show the draft and send only after the user confirms",
        "Send and then tell the user",
        "Hide the send button",
      ],
      answer: 1,
      why: "AI should suggest; the person decides. Anything that sends, buys or deletes needs a clear confirmation.",
    },
  ],
};

const l33: Lesson = {
  id: "3-3",
  module: 3,
  title: "Testing AI features with test cases",
  minutes: 25,
  summary: "Test the parts you control with unit tests, and check AI quality with a small set of example cases.",
  sections: [
    {
      heading: "AI output changes, your code shouldn't",
      paragraphs: [
        "The same prompt can give a slightly different answer each time, so you can't test the AI with \"the reply must equal this exact sentence\". But most of an AI feature is normal code: building the prompt, redacting, parsing JSON, handling errors. Test that code with fast, normal unit tests.",
      ],
    },
    {
      heading: "Unit tests for the parts you control",
      bullets: [
        "redact(): emails and phones are removed, normal text is untouched.",
        "parseTasks(): good JSON works; broken JSON, empty lists and bad values return null.",
        "friendlyMessage() and shouldRetry(): each error gives the right result.",
        "Use a fake server (a mock) in UI tests so they're fast and don't cost money.",
      ],
    },
    {
      heading: "Evals: test cases for the AI itself",
      paragraphs: [
        "An eval is a list of example inputs with checks for each output. Start with 10–30 real examples, including hard and weird ones. For each, check properties, not exact words:",
      ],
      bullets: [
        "Is it valid JSON that passes your parser?",
        "Is it in the right language and under the length limit?",
        "Does it include the must-have facts (or avoid forbidden ones)?",
        "Does it politely refuse unsafe requests?",
      ],
    },
    {
      heading: "Run evals every time you change something",
      paragraphs: [
        "Changing the prompt, the model, or the settings can fix one case and break three others. Run your eval set before each release and compare the pass rate, average speed and cost. Keep a short note of the results so you can see if things get better or worse.",
        "When a user reports a bad answer, turn it into a new test case. Your eval set grows from real problems.",
      ],
    },
  ],
  tips: {
    ios: "New Xcode projects use Swift Testing: @Test functions with #expect(...). XCTest still works too. Run tests with Cmd+U.",
    android: "Pure Kotlin functions (like redact) go in src/test as local JUnit tests. They run on your computer in seconds, no emulator needed.",
    flutter: "Put tests in the test/ folder and run flutter test. Pure Dart functions don't need a device.",
    rn: "Expo projects can use jest-expo. Put tests next to your code as name.test.ts and run npx jest.",
  },
  code: {
    ios: code`
      import Testing
      @testable import MyApp

      @Test func removesEmail() {
          #expect(redact("Write to sokha@example.com") == "Write to [email]")
      }

      @Test func removesPhone() {
          #expect(redact("Call +855 12 345 678") == "Call [phone]")
      }

      @Test func keepsNormalText() {
          #expect(redact("Meet at 10:30 in room 4") == "Meet at 10:30 in room 4")
      }
    `,
    android: code`
      import org.junit.Assert.assertEquals
      import org.junit.Test

      class RedactTest {
          @Test
          fun removesEmail() {
              assertEquals("Write to [email]", redact("Write to sokha@example.com"))
          }

          @Test
          fun removesPhone() {
              assertEquals("Call [phone]", redact("Call +855 12 345 678"))
          }

          @Test
          fun keepsNormalText() {
              assertEquals("Meet at 10:30 in room 4", redact("Meet at 10:30 in room 4"))
          }
      }
    `,
    flutter: code`
      import 'package:flutter_test/flutter_test.dart';
      import 'package:my_app/redact.dart';

      void main() {
        test('removes email', () {
          expect(redact('Write to sokha@example.com'), 'Write to [email]');
        });

        test('removes phone', () {
          expect(redact('Call +855 12 345 678'), 'Call [phone]');
        });

        test('keeps normal text', () {
          expect(redact('Meet at 10:30 in room 4'), 'Meet at 10:30 in room 4');
        });
      }
    `,
    rn: code`
      import { redact } from './redact';

      test('removes email', () => {
        expect(redact('Write to sokha@example.com')).toBe('Write to [email]');
      });

      test('removes phone', () => {
        expect(redact('Call +855 12 345 678')).toBe('Call [phone]');
      });

      test('keeps normal text', () => {
        expect(redact('Meet at 10:30 in room 4')).toBe('Meet at 10:30 in room 4');
      });
    `,
  },
  lab: {
    task: "Write unit tests for parseTasks() from Lesson 2.3. One test is done for you. Add tests for: broken JSON returns nothing, an empty task list returns nothing, minutes of 0 returns nothing, and extra unknown fields are fine.",
    starter: {
      ios: code`
        import Testing
        @testable import MyApp

        @Test func parsesGoodJSON() {
            let list = parseTasks(#"{"tasks":[{"title":"Read lesson","minutes":15}]}"#)
            #expect(list?.tasks.count == 1)
            #expect(list?.tasks.first?.minutes == 15)
        }

        // TODO: @Test func rejectsBrokenJSON()   -> parseTasks("not json") == nil
        // TODO: @Test func rejectsEmptyList()    -> {"tasks":[]}
        // TODO: @Test func rejectsZeroMinutes()  -> minutes: 0
        // TODO: @Test func ignoresExtraFields()  -> add "note":"hi" to a task, still parses
      `,
      android: code`
        import org.junit.Assert.assertEquals
        import org.junit.Assert.assertNull
        import org.junit.Test

        class ParseTasksTest {
            @Test
            fun parsesGoodJson() {
                val list = parseTasks("""{"tasks":[{"title":"Read lesson","minutes":15}]}""")
                assertEquals(1, list?.tasks?.size)
                assertEquals(15, list?.tasks?.first()?.minutes)
            }

            // TODO: rejectsBrokenJson   -> assertNull(parseTasks("not json"))
            // TODO: rejectsEmptyList    -> {"tasks":[]}
            // TODO: rejectsZeroMinutes  -> "minutes":0
            // TODO: ignoresExtraFields  -> add "note":"hi", still parses
        }
      `,
      flutter: code`
        import 'package:flutter_test/flutter_test.dart';
        import 'package:my_app/parse_tasks.dart';

        void main() {
          test('parses good JSON', () {
            final tasks = parseTasks('{"tasks":[{"title":"Read lesson","minutes":15}]}');
            expect(tasks, hasLength(1));
            expect(tasks!.first.minutes, 15);
          });

          // TODO: test('rejects broken JSON')   -> expect(parseTasks('not json'), isNull)
          // TODO: test('rejects empty list')    -> {"tasks":[]}
          // TODO: test('rejects zero minutes')  -> "minutes":0
          // TODO: test('ignores extra fields')  -> add "note":"hi", still parses
        }
      `,
      rn: code`
        import { parseTasks } from './parseTasks';

        test('parses good JSON', () => {
          const list = parseTasks('{"tasks":[{"title":"Read lesson","minutes":15}]}');
          expect(list?.tasks).toHaveLength(1);
          expect(list?.tasks[0].minutes).toBe(15);
        });

        // TODO: test('rejects broken JSON')   -> expect(parseTasks('not json')).toBeNull()
        // TODO: test('rejects empty list')    -> {"tasks":[]}
        // TODO: test('rejects zero minutes')  -> "minutes":0
        // TODO: test('ignores extra fields')  -> add "note":"hi", still parses
      `,
    },
    hint: "Each test checks one thing and has a name that says what it checks. Copy the first test, change the input, and change what you expect. For the \"bad\" cases, you expect nothing (nil / null) back.",
    checks: [
      "There are at least 5 tests, each with a clear name",
      "Broken JSON, an empty list and 0 minutes all expect nothing back",
      "Extra fields still parse correctly",
      "You ran the tests in your editor and they pass",
    ],
  },
  quiz: [
    {
      q: "Why can't you test an AI reply with an exact-match check?",
      options: [
        "Tests can't read text",
        "The same prompt can give different wording each time",
        "AI replies are encrypted",
        "Exact matches are too slow",
      ],
      answer: 1,
      why: "Model output varies. Check properties instead: valid JSON, length, language, must-have facts.",
    },
    {
      q: "What is an eval set?",
      options: [
        "A list of example inputs with checks for each output",
        "The app's crash log",
        "A list of users who paid",
        "A type of AI model",
      ],
      answer: 0,
      why: "Evals let you measure quality with real examples and spot when a change makes things worse.",
    },
    {
      q: "A user reports a bad AI answer. What's a great next step?",
      options: [
        "Ignore it; AI is random",
        "Add it as a new test case to your eval set, then fix the prompt",
        "Switch off the feature forever",
        "Delete the user's account",
      ],
      answer: 1,
      why: "Real problems make the best test cases, and the test shows when your fix works and stays working.",
    },
  ],
};

// ---------------------------------------------------------------------------
// Module 4 · Capstone
// ---------------------------------------------------------------------------

const STACK: Record<Platform, string> = {
  ios: "Swift + SwiftUI, iOS 17 or newer",
  android: "Kotlin + Jetpack Compose, Android 8 (API 26) or newer",
  flutter: "Flutter (Dart), Android and iOS",
  rn: "React Native with Expo + TypeScript, Android and iOS",
};

const RUN_TESTS: Record<Platform, string> = {
  ios: "Cmd+U in Xcode",
  android: "./gradlew test",
  flutter: "flutter test",
  rn: "npx jest",
};

function specStarter(p: Platform) {
  return code`
    # Spec: Ask-a-photo (AI feature)
    # Fill in every TODO. Short, clear sentences. Then give it to your AI coding agent.

    ## Goal (one sentence)
    TODO: e.g. "Let users take a photo of a note and get a short summary."

    ## User story
    As a TODO, I want to TODO, so that TODO.

    ## Screens
    1. TODO: e.g. Home with a "Scan note" button
    2. TODO: e.g. Result screen with the summary and "Copy" / "Report" buttons

    ## Data and AI
    - On-device: TODO (e.g. read text from the photo)
    - Cloud (through OUR server at /api/summarize): TODO
    - Sent to the server: TODO (only the text, after redact())

    ## Rules (must follow)
    - Tech: @@STACK@@
    - No API keys in the app. Never.
    - Ask for consent before the first cloud request.
    - Show loading, success and error states.
    - TODO: one more rule that matters for your app

    ## Done when
    - [ ] TODO: something a user can see and check
    - [ ] TODO
    - [ ] Tests for parsing and redaction pass (@@RUN@@)

    ## Out of scope (don't build yet)
    - TODO
  `
    .replace("@@STACK@@", STACK[p])
    .replace("@@RUN@@", RUN_TESTS[p]);
}

const l41: Lesson = {
  id: "4-1",
  module: 4,
  title: "Direct an AI coding agent and review its code",
  minutes: 30,
  summary: "Write a clear spec, let an AI agent build in small steps, and review every change like a senior developer.",
  sections: [
    {
      heading: "Your new job: be the director",
      paragraphs: [
        "AI coding agents (in your editor or terminal) can write whole features. They are fast, but they don't know your goals, your users or your rules. Without clear direction they guess, and guesses become bugs.",
        "You give direction with a spec: a short document that says what to build, the rules, and how to know it's done.",
      ],
    },
    {
      heading: "What goes in a good spec",
      bullets: [
        "Goal: one sentence about what the user gets.",
        "Screens and steps: what the user sees and does, in order.",
        "Data: what is stored, what is sent, and where.",
        "Rules: tech stack and versions, \"no API keys in the app\", consent, error states, accessibility.",
        "Done when: a checklist anyone can test by hand.",
        "Out of scope: what NOT to build yet, so the agent doesn't wander.",
      ],
    },
    {
      heading: "Work in small steps",
      paragraphs: [
        "Ask the agent for a plan first and read it. Then build one step at a time: one screen, one function, one test. Small changes are easy to review, and if one is wrong you throw away minutes of work, not hours.",
        "Use version control (git). Commit after each step that works, so you can always go back.",
      ],
    },
    {
      heading: "Review every change",
      bullets: [
        "Does it build and run? Try it yourself on a simulator or phone.",
        "Does it match the spec and the \"done when\" list?",
        "Secrets: any API keys, passwords or tokens in the code?",
        "Errors: what happens offline, on a slow network, with empty input?",
        "Permissions and data: does it ask for or send more than needed?",
        "New packages: are they needed, well-known and maintained?",
        "Tests: are there tests, and do they pass?",
      ],
      paragraphs: [
        "Never accept code you don't understand. Ask the agent (or your AI tutor) to explain it line by line. Explaining is part of learning, and it's how you catch mistakes.",
      ],
    },
  ],
  lab: {
    task: "Write a real spec for a small AI feature in your own app (or use the photo-summary example). Fill in every TODO. When you're done, use \"Ask AI to review my code\" to get feedback on your spec: is anything unclear or missing?",
    starter: {
      ios: specStarter("ios"),
      android: specStarter("android"),
      flutter: specStarter("flutter"),
      rn: specStarter("rn"),
    },
    hint: "Read your spec as if you were a new developer who has never met you. Could you build it without asking a question? Every \"done when\" line should be something you can check by tapping around the app.",
    checks: [
      "The goal is one clear sentence",
      "It says exactly what data is sent and where",
      "It includes \"no API keys in the app\" and consent rules",
      "Every \"done when\" item can be checked by hand",
      "It has an \"out of scope\" list",
    ],
  },
  quiz: [
    {
      q: "What's the best first thing to ask a coding agent for a new feature?",
      options: [
        "\"Build the whole app now\"",
        "A plan based on your spec, before any code",
        "To pick the feature for you",
        "To skip tests to save time",
      ],
      answer: 1,
      why: "Reading the plan first catches misunderstandings early, before they turn into lots of code.",
    },
    {
      q: "The agent's code works, but you don't understand one part. What do you do?",
      options: [
        "Accept it; it works",
        "Ask it to explain until you understand, then decide",
        "Delete the whole project",
        "Add more features on top",
      ],
      answer: 1,
      why: "You are responsible for code you ship. Understanding it is how you spot bugs and security problems.",
    },
    {
      q: "Why include an \"out of scope\" list in a spec?",
      options: [
        "To make the spec longer",
        "So the agent doesn't build extra things you didn't ask for",
        "Because app stores require it",
        "To list bugs",
      ],
      answer: 1,
      why: "Agents like to be helpful and may add extras. Saying what not to build keeps changes small and reviewable.",
    },
  ],
};

const l42: Lesson = {
  id: "4-2",
  module: 4,
  title: "Prepare your app for the store",
  minutes: 25,
  summary: "Versions, permissions, privacy answers, AI content rules and testers: everything a store review checks.",
  sections: [
    {
      heading: "The basics every store needs",
      bullets: [
        "A unique app id (bundle id on iOS, application id on Android). It can't change after release.",
        "A version name people see (1.0.0) and a build number that goes up with every upload.",
        "App icon, name, short description and screenshots from real screens.",
        "A privacy policy link that matches what your app really does.",
        "Developer accounts: Apple Developer Program (yearly fee) and Google Play Console (one-time fee).",
      ],
    },
    {
      heading: "Permissions: ask only for what you use, and say why",
      paragraphs: [
        "On iOS, every permission (camera, photos, microphone) needs a usage description in Info.plist. iOS shows that text when it asks the user, and App Review rejects vague text like \"needs camera\". Say what the user gets: \"We use the camera to scan your notes so AI can summarise them.\"",
        "On Android, declare permissions in AndroidManifest.xml and ask at runtime for dangerous ones (camera, microphone, location) at the moment the user needs the feature.",
      ],
    },
    {
      heading: "Privacy answers and AI rules",
      bullets: [
        "Apple asks for App Privacy details (the privacy \"nutrition label\"). Google Play asks you to fill in the Data safety form. Use your data map from Lesson 3.2.",
        "Tell users and get permission before sending personal data to a third-party AI.",
        "Google Play's AI-generated content policy expects a way for users to report offensive AI output inside the app.",
        "If your app needs a login, give reviewers a demo account in the review notes.",
      ],
    },
    {
      heading: "Test with real people first",
      paragraphs: [
        "Before the public release, send a build to testers: TestFlight on iOS, and the internal or closed testing tracks in Google Play Console. New personal Play developer accounts must run a closed test with a group of testers for a period before they can publish to everyone, so plan time for it.",
        "Turn on crash reporting (for example Firebase Crashlytics or Sentry) so you see problems before users write reviews.",
      ],
    },
  ],
  tips: {
    ios: "Set Version and Build in your target's General tab. Archive with Product > Archive, then upload from the Organizer to App Store Connect.",
    android: "Upload an Android App Bundle (.aab). Use Play App Signing; keep your upload key safe and backed up.",
    flutter: "Version lives in pubspec.yaml as 1.0.0+1 (name+build). Build with flutter build appbundle and flutter build ipa.",
    rn: "EAS Build makes store builds in the cloud (eas build), and EAS Submit uploads them (eas submit).",
  },
  lab: {
    task: "Fill in the release settings for your app: the version, the build number and a clear camera permission message for an AI photo feature. Use your own app id (reverse domain, like com.yourname.notesai).",
    starter: {
      ios: code`
        <!-- Info.plist: iOS shows these messages when your app asks for access -->
        <key>NSCameraUsageDescription</key>
        <string></string> <!-- TODO: say what the user gets, in plain words -->

        <key>NSPhotoLibraryUsageDescription</key>
        <string></string> <!-- TODO: only if you really pick photos; otherwise delete -->

        <!--
          In Xcode > your target > General:
          TODO: Bundle Identifier: com.yourname.yourapp
          TODO: Version: 1.0.0
          TODO: Build: 1   (go up by 1 for every upload)
        -->
      `,
      android: code`
        // app/build.gradle.kts
        android {
            defaultConfig {
                applicationId = "com.example.app" // TODO: your own id. Can't change after release!
                versionCode = 0    // TODO: 1, then +1 for every upload
                versionName = ""   // TODO: what users see, e.g. "1.0.0"
            }
        }

        // app/src/main/AndroidManifest.xml
        // TODO: add only what you use:
        // <uses-permission android:name="android.permission.INTERNET" />
        // <uses-permission android:name="android.permission.CAMERA" />
        // Remember: ask for CAMERA at runtime, right when the user taps "Scan".
      `,
      flutter: code`
        # pubspec.yaml
        name: my_ai_app
        description: "" # TODO: one clear sentence about your app
        version: 0.0.0+0 # TODO: 1.0.0+1  (version name + build number)

        # ios/Runner/Info.plist
        # TODO: add NSCameraUsageDescription with a plain-words reason

        # android/app/src/main/AndroidManifest.xml
        # TODO: add the CAMERA permission (and INTERNET)
        # TODO: applicationId lives in android/app/build.gradle(.kts)
      `,
      rn: code`
        {
          "expo": {
            "name": "",
            "slug": "my-ai-app",
            "version": "",
            "ios": {
              "bundleIdentifier": "",
              "buildNumber": "",
              "infoPlist": {
                "NSCameraUsageDescription": ""
              }
            },
            "android": {
              "package": "",
              "versionCode": 0,
              "permissions": ["CAMERA"]
            }
          }
        }
      `,
    },
    hint: "Version names are for people (1.0.0). Build numbers are for the store and must go up with every upload. A good permission message answers \"what do I get?\" in one sentence.",
    checks: [
      "The app id is your own reverse-domain id",
      "Version is 1.0.0 and build number is 1",
      "The camera message explains the benefit in plain words",
      "No permissions you don't use are listed",
    ],
  },
  quiz: [
    {
      q: "Which camera permission message is most likely to pass App Review?",
      options: [
        "\"Camera needed\"",
        "\"This app requires camera access\"",
        "\"We use the camera to scan your notes so AI can summarise them\"",
        "An empty message",
      ],
      answer: 2,
      why: "Reviewers and users want to know why. A specific, honest reason builds trust.",
    },
    {
      q: "You upload a fixed build of version 1.0.0. What must change?",
      options: ["The app id", "The build number (it must go up)", "The app name", "Nothing"],
      answer: 1,
      why: "Stores reject uploads that reuse a build number. The version name can stay the same.",
    },
    {
      q: "What does Google Play expect from apps that generate content with AI?",
      options: [
        "Nothing special",
        "A way for users to report offensive AI output in the app",
        "A paid subscription",
        "That the AI runs offline",
      ],
      answer: 1,
      why: "Play's AI-generated content policy asks for in-app reporting so harmful output can be flagged and fixed.",
    },
  ],
};

function readmeStarter(p: Platform) {
  return code`
    # TODO: App name

    TODO: One sentence: who it's for and what it does.

    ## Demo
    TODO: link to a 60-second screen recording
    TODO: 2–3 screenshots

    ## The AI feature
    - What it does: TODO
    - Runs: on-device / cloud (through my server) / both — TODO
    - Data sent: TODO (and what is never sent)
    - Safety: consent screen, redaction, report button — TODO

    ## Built with
    - @@STACK@@
    - TODO: key packages

    ## How I tested it
    - Unit tests: TODO (run with @@RUN@@)
    - Eval set: TODO cases, pass rate TODO%

    ## What I learned / what's next
    - TODO
  `
    .replace("@@STACK@@", STACK[p])
    .replace("@@RUN@@", RUN_TESTS[p]);
}

const l43: Lesson = {
  id: "4-3",
  module: 4,
  title: "Ship your capstone AI app",
  minutes: 30,
  summary: "Pick one AI feature, finish it well, release it to testers, and show your work.",
  sections: [
    {
      heading: "Small and finished beats big and half-done",
      paragraphs: [
        "Your capstone is one app with one great AI feature. Pick something you or a friend would really use: summarise a photo of notes, explain an error message, turn a voice memo into a to-do list, practise a language.",
        "A finished small app teaches you more, and impresses employers and teachers more, than a big app that only half works.",
      ],
    },
    {
      heading: "A simple plan",
      bullets: [
        "Step 1: write the spec (Lesson 4.1) and the data map (Lesson 3.2).",
        "Step 2: build the screens with fake AI replies first, so the UI is done.",
        "Step 3: connect your server and the real AI. Add loading, errors and streaming.",
        "Step 4: add consent, redaction, a report button, tests and a small eval set.",
        "Step 5: send it to testers, fix the top problems, then prepare the store listing.",
      ],
    },
    {
      heading: "Definition of done",
      bullets: [
        "It works on a real phone, not just the simulator.",
        "No API keys in the app; the AI call goes through your server.",
        "Loading, empty and error states all look good.",
        "Tests pass and your eval pass rate is written down.",
        "At least 3 people have used it, and you fixed what confused them.",
      ],
    },
    {
      heading: "Show your work",
      paragraphs: [
        "Put the code on GitHub with a clear README: what it does, a short demo video, screenshots, how the AI feature works, how you kept data safe, and how you tested it. This is your portfolio. In interviews, be ready to explain any line, especially the parts an AI agent wrote.",
      ],
    },
  ],
  lab: {
    task: "Write the README for your capstone app. Fill in every TODO. A good README lets someone understand your app in one minute, without running it.",
    starter: {
      ios: readmeStarter("ios"),
      android: readmeStarter("android"),
      flutter: readmeStarter("flutter"),
      rn: readmeStarter("rn"),
    },
    hint: "Write the first sentence last: once everything else is filled in, you'll know how to describe your app in one line. Be honest about limits; it shows you understand your app.",
    checks: [
      "The first line says who the app is for and what it does",
      "It explains where the AI runs and what data is sent",
      "It shows how you tested (tests + eval pass rate)",
      "It has a demo video or screenshots",
    ],
  },
  quiz: [
    {
      q: "What makes the strongest capstone?",
      options: [
        "Ten AI features that half work",
        "One useful AI feature that is finished, safe and tested",
        "A copy of a famous app",
        "A long list of ideas",
      ],
      answer: 1,
      why: "Finishing well shows real skill: UI, networking, safety, testing and shipping.",
    },
    {
      q: "Why build the screens with fake AI replies first?",
      options: [
        "Real AI isn't allowed in apps",
        "So the UI is finished and testable without waiting on, or paying for, the AI",
        "Fake replies are better",
        "To hide the AI from reviewers",
      ],
      answer: 1,
      why: "Separating UI from the AI call keeps steps small and lets you test every state (loading, error, empty) easily.",
    },
    {
      q: "An interviewer asks about code an AI agent wrote in your app. What should you be able to do?",
      options: [
        "Say \"the AI wrote it\"",
        "Explain what it does and why you accepted it",
        "Change the subject",
        "Delete it from GitHub",
      ],
      answer: 1,
      why: "You own every line you ship. Explaining it shows you can direct and review AI, the key skill for modern developers.",
    },
  ],
};

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export const MODULES: Module[] = [
  {
    n: 1,
    title: "Mobile foundations",
    blurb: "Screens, state, lists and navigation: the base of every app.",
    lessons: [l11, l12, l13],
  },
  {
    n: 2,
    title: "Calling AI from your app",
    blurb: "Talk to AI safely through your server, stream replies and handle errors.",
    lessons: [l21, l22, l23],
  },
  {
    n: 3,
    title: "On-device AI and privacy",
    blurb: "Run AI on the phone, protect user data, and test AI features.",
    lessons: [l31, l32, l33],
  },
  {
    n: 4,
    title: "Capstone: ship your AI app",
    blurb: "Direct AI agents, prepare for the store, and ship a real app.",
    lessons: [l41, l42, l43],
  },
];

/** All lessons in order. */
export const LESSONS: Lesson[] = MODULES.flatMap((m) => m.lessons);

export function getLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export function moduleOf(id: string): Module | undefined {
  const lesson = getLesson(id);
  return lesson ? MODULES.find((m) => m.n === lesson.module) : undefined;
}

/** The first lesson (in order) that isn't completed, or null when all are done. */
export function nextLesson(completedIds: readonly string[]): Lesson | null {
  const done = new Set(completedIds);
  return LESSONS.find((l) => !done.has(l.id)) ?? null;
}

export function lessonIndex(id: string): number {
  return LESSONS.findIndex((l) => l.id === id);
}

/** Module titles that match the learner's plan (e.g. "Flutter foundations"). */
export function moduleTitle(n: number, profile?: Pick<Profile, "platform" | "hours" | "aiLevel"> | null): string {
  if (profile) return buildPlan(profile)[n - 1]?.title ?? MODULES[n - 1].title;
  return MODULES[n - 1]?.title ?? "";
}

/** Questions needed to pass: 2 of 3, or all of 2. */
export function passMark(total: number): number {
  return Math.ceil((total * 2) / 3);
}

export function platformLabel(p: Platform): string {
  return `${PLATFORMS[p].name} · ${PLATFORMS[p].lang}`;
}

/** "1-2" → "1.2", the number shown to learners. */
export function lessonNumber(id: string): string {
  return id.replace("-", ".");
}

// ---------------------------------------------------------------------------
// Pacing: spread the lessons over the plan's weeks (same length as buildPlan).
// ---------------------------------------------------------------------------

/** Total weeks in the plan: 12 weeks at 5 hours a week, faster or slower with more or less time. */
export function planWeeks(hours: number): number {
  return Math.min(24, Math.max(4, Math.round((12 * 5) / hours)));
}

/** The plan week (1-based) a lesson is scheduled for. */
export function scheduledWeek(lessonId: string, hours: number): number {
  const i = Math.max(0, lessonIndex(lessonId));
  return Math.floor((i * planWeeks(hours)) / LESSONS.length) + 1;
}

/** Which week of the plan the learner is in, counted from when they made the plan. */
export function currentWeek(profile: Pick<Profile, "createdAt" | "hours">, now = new Date()): number {
  const start = new Date(profile.createdAt).getTime();
  const weeks = Number.isFinite(start) ? Math.floor((now.getTime() - start) / (7 * 24 * 60 * 60 * 1000)) + 1 : 1;
  return Math.min(planWeeks(profile.hours), Math.max(1, weeks));
}

/** Lessons the plan expects to be done by the end of the given week. */
export function expectedDone(week: number, hours: number): number {
  return LESSONS.filter((l) => scheduledWeek(l.id, hours) <= week).length;
}

/** Plain-words pace, e.g. "2 lessons a week". */
export function paceLabel(hours: number): string {
  const perWeek = LESSONS.length / planWeeks(hours);
  if (perWeek < 1) return `1 lesson every ${Math.round(1 / perWeek)} weeks`;
  const n = Math.round(perWeek);
  return n === 1 ? "1 lesson a week" : `${n} lessons a week`;
}

// ---------------------------------------------------------------------------
// Short study aids: the one key idea per lesson (shown next to the code lab and
// used as a flashcard), and a short topic name for "Explain … simply" chips.
// ---------------------------------------------------------------------------

export const KEY_IDEAS: Record<string, { topic: string; idea: string }> = {
  "1-1": { topic: "layouts", idea: "Describe the screen, don't draw it: put small pieces in rows, columns and layers, and use padding and spacing instead of empty pieces." },
  "1-2": { topic: "state", idea: "State is a value that can change while the screen is open. Change the state and the UI updates itself. Compute values like \"can send\" from state; don't store them twice." },
  "1-3": { topic: "lists and navigation", idea: "A list shows data, not hand-made rows. Give every item a stable id, and pass the id (not a big object) to the next screen." },
  "2-1": { topic: "calling an AI API", idea: "Never put an AI key in your app. The app calls your own server, and only the server talks to the AI. Every call can load, succeed or fail: show all three." },
  "2-2": { topic: "streaming", idea: "A stream delivers values over time. Add each piece to the reply as it arrives, rebuild only what changed, and cancel the stream when the user taps Stop or leaves." },
  "2-3": { topic: "prompts and JSON output", idea: "A good prompt is a small spec. Ask for JSON, check it before you use it, and plan for time-outs, rate limits (429) and server errors (5xx)." },
  "3-1": { topic: "on-device vs cloud AI", idea: "On-device AI is private, works offline and costs nothing per call; cloud AI is smarter but sends data away. Put the safety rules first and fall back to on-device." },
  "3-2": { topic: "AI privacy", idea: "Know exactly what leaves the phone. Ask before sending personal data, remove private details first, and keep the app working when the user says no." },
  "3-3": { topic: "testing AI features", idea: "Unit-test the code you control (parsing, rules). Check the AI itself with a small set of example cases (evals), and run them every time you change a prompt or model." },
  "4-1": { topic: "AI coding agents", idea: "You are the director: write a clear spec, let the agent work in small steps, and review every change before you accept it." },
  "4-2": { topic: "store release", idea: "Version names are for people, build numbers are for the store and always go up. Ask only for permissions you use, and say in one sentence what the user gets." },
  "4-3": { topic: "shipping your app", idea: "Small and finished beats big and half-done. Pick one AI feature, define when it is done, test with real people, and show your work." },
};

export function keyIdea(id: string): string {
  return KEY_IDEAS[id]?.idea ?? "";
}

/** Short topic for chips like "Explain streaming simply". */
export function lessonTopic(id: string): string {
  return KEY_IDEAS[id]?.topic ?? "this lesson";
}

/** Rough split of a lesson's time: reading vs code lab (quiz is a few questions). */
export function lessonMinutes(lesson: Lesson): { read: number; lab: number } {
  const read = Math.max(5, Math.round(lesson.minutes * 0.4));
  return { read, lab: Math.max(5, lesson.minutes - read) };
}
