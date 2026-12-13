// Starter code files for a new project, per platform, plus the small code templates the
// demo agent (no API key) uses to add a feature or a test. Shared by browser and server.

import type { Platform } from "./profile";

export type ProjectFile = { path: string; content: string };

/** Placeholder line in every starter home screen; the first agent step replaces it. */
export const PLACEHOLDER = "Nothing here yet. Ask the AI agent to build your first feature.";

/** "Trip buddy!" -> "TripBuddy" */
export function pascal(text: string) {
  const words = text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => /^[A-Za-z0-9]+$/.test(w));
  const out = words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("");
  return /^[A-Za-z]/.test(out) ? out : `App${out}`;
}
export const camel = (text: string) => {
  const p = pascal(text);
  return p[0].toLowerCase() + p.slice(1);
};
export const snake = (text: string) => pascal(text).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

/** Escapes text for a string literal in any of our four languages. */
export const lit = (text: string) => text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\$/g, "").replace(/\n/g, " ");

export function starterFiles(platform: Platform, appName: string): ProjectFile[] {
  const name = appName.trim() || "My AI app";
  const id = pascal(name);
  switch (platform) {
    case "flutter":
      return [
        {
          path: "pubspec.yaml",
          content: `name: ${snake(name) || "my_app"}\ndescription: ${lit(name)}\nversion: 0.1.0\n\nenvironment:\n  sdk: ">=3.4.0 <4.0.0"\n\ndependencies:\n  flutter:\n    sdk: flutter\n\ndev_dependencies:\n  flutter_test:\n    sdk: flutter\n`,
        },
        {
          path: "lib/main.dart",
          content: `import 'package:flutter/material.dart';\n\nimport 'screens/home_screen.dart';\n\nvoid main() {\n  runApp(const MyApp());\n}\n\nclass MyApp extends StatelessWidget {\n  const MyApp({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return MaterialApp(\n      title: "${lit(name)}",\n      theme: ThemeData(colorSchemeSeed: Colors.blue, useMaterial3: true),\n      home: const HomeScreen(),\n    );\n  }\n}\n`,
        },
        {
          path: "lib/screens/home_screen.dart",
          content: `import 'package:flutter/material.dart';\n\nclass HomeScreen extends StatelessWidget {\n  const HomeScreen({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return Scaffold(\n      appBar: AppBar(title: const Text("${lit(name)}")),\n      body: ListView(\n        padding: const EdgeInsets.all(16),\n        children: [\n          const Text("${PLACEHOLDER}"),\n        ],\n      ),\n    );\n  }\n}\n`,
        },
      ];
    case "ios":
      return [
        {
          path: `${id}/${id}App.swift`,
          content: `import SwiftUI\n\n@main\nstruct ${id}App: App {\n    var body: some Scene {\n        WindowGroup {\n            ContentView()\n        }\n    }\n}\n`,
        },
        {
          path: `${id}/ContentView.swift`,
          content: `import SwiftUI\n\nstruct ContentView: View {\n    var body: some View {\n        NavigationStack {\n            ScrollView {\n                VStack(alignment: .leading, spacing: 12) {\n                    Text("${PLACEHOLDER}")\n                }\n                .padding()\n            }\n            .navigationTitle("${lit(name)}")\n        }\n    }\n}\n`,
        },
      ];
    case "android":
      return [
        {
          path: "app/src/main/java/com/example/app/MainActivity.kt",
          content: `package com.example.app\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\nimport androidx.activity.compose.setContent\nimport com.example.app.ui.HomeScreen\n\nclass MainActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        setContent { HomeScreen() }\n    }\n}\n`,
        },
        {
          path: "app/src/main/java/com/example/app/ui/HomeScreen.kt",
          content: `package com.example.app.ui\n\nimport androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.unit.dp\n\n@Composable\nfun HomeScreen() {\n    Column(modifier = Modifier.padding(16.dp)) {\n        Text("${lit(name)}")\n        Text("${PLACEHOLDER}")\n    }\n}\n`,
        },
      ];
    case "rn":
      return [
        {
          path: "package.json",
          content: `{\n  "name": "${snake(name).replace(/_/g, "-") || "my-app"}",\n  "version": "0.1.0",\n  "main": "App.tsx",\n  "dependencies": {\n    "expo": "*",\n    "react": "*",\n    "react-native": "*"\n  }\n}\n`,
        },
        {
          path: "App.tsx",
          content: `import { SafeAreaView, ScrollView, StyleSheet, Text } from "react-native";\n\nexport default function App() {\n  return (\n    <SafeAreaView style={styles.safe}>\n      <ScrollView contentContainerStyle={styles.container}>\n        <Text style={styles.title}>${name.replace(/[<>{}]/g, "")}</Text>\n        <Text>${PLACEHOLDER}</Text>\n      </ScrollView>\n    </SafeAreaView>\n  );\n}\n\nconst styles = StyleSheet.create({\n  safe: { flex: 1 },\n  container: { padding: 16, gap: 12 },\n  title: { fontSize: 24, fontWeight: "700" },\n});\n`,
        },
      ];
  }
}

/** Where the demo agent puts things, and how it writes them, per platform. */
export type Layout = {
  /** The home screen file (found by name in the project's files). */
  home: (files: ProjectFile[]) => string | undefined;
  /** Opens / closes the list of things on the home screen. */
  listOpen: RegExp;
  listClose: RegExp;
  featurePath: (files: ProjectFile[], fn: string) => string;
  testPath: (files: ProjectFile[], name: string) => string;
  importLine: (fn: string, homePath: string, featurePath: string) => string;
  /** One line that shows the feature on the home screen. */
  useLine: (fn: string, sample: string) => string;
  featureFile: (o: { fn: string; item: string; goal: string; notes: string[] }) => string;
  testFile: (o: { tests: { fn: string; item: string }[]; app: string }) => string;
};

const find = (files: ProjectFile[], re: RegExp) => files.find((f) => re.test(f.path))?.path;
const iosRoot = (files: ProjectFile[]) => find(files, /ContentView\.swift$/)?.split("/").slice(0, -1).join("/") || "App";

function header(prefix: string, o: { item: string; goal: string; notes: string[] }) {
  return [
    `${prefix} Feature: ${o.item}`,
    o.goal && `${prefix} Part of: ${o.goal.slice(0, 140)}`,
    ...o.notes.map((n) => `${prefix} ${n}`),
    `${prefix} Written by the demo agent from your spec. Replace the body with your real logic.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const LAYOUT: Record<Platform, Layout> = {
  flutter: {
    home: (files) => find(files, /home_screen\.dart$/) ?? find(files, /\.dart$/),
    listOpen: /children: \[\s*$/,
    listClose: /^\s*\],\s*$/,
    featurePath: (_f, fn) => `lib/features/${snake(fn)}.dart`,
    testPath: (_f, name) => `test/${snake(name)}_test.dart`,
    importLine: (fn) => `import '../features/${snake(fn)}.dart';`,
    useLine: (fn, sample) => `Text(${fn}("${lit(sample)}").message),`,
    featureFile: (o) => {
      const T = o.fn[0].toUpperCase() + o.fn.slice(1);
      return `${header("//", o)}\n\nclass ${T}Result {\n  const ${T}Result({required this.ok, required this.message});\n\n  final bool ok;\n  final String message;\n}\n\n/// Checks "${lit(o.item)}" for one input.\n/// Never throws: a problem becomes a friendly message.\n${T}Result ${o.fn}(String input) {\n  final value = input.trim();\n  if (value.isEmpty) {\n    return const ${T}Result(ok: false, message: "Nothing to check yet.");\n  }\n  return ${T}Result(ok: true, message: "Ready: $value");\n}\n`;
    },
    testFile: (o) =>
      `import 'package:flutter_test/flutter_test.dart';\n\n${o.tests.map((t) => `import '../lib/features/${snake(t.fn)}.dart';`).join("\n")}\n\nvoid main() {\n${o.tests
        .map(
          (t) =>
            `  group("${lit(t.item)}", () {\n    test("works for a normal input", () {\n      expect(${t.fn}("sample").ok, isTrue);\n    });\n    test("gives a friendly message for empty input", () {\n      expect(${t.fn}("  ").ok, isFalse);\n    });\n  });`,
        )
        .join("\n\n")}\n}\n`,
  },
  ios: {
    home: (files) => find(files, /ContentView\.swift$/) ?? find(files, /\.swift$/),
    listOpen: /VStack\(.*\) \{\s*$/,
    listClose: /^\s*\}\s*$/,
    featurePath: (files, fn) => `${iosRoot(files)}/Features/${fn[0].toUpperCase() + fn.slice(1)}.swift`,
    testPath: (files, name) => `${iosRoot(files)}Tests/${pascal(name)}Tests.swift`,
    importLine: () => "",
    useLine: (fn, sample) => `Text(${fn}("${lit(sample)}").message)`,
    featureFile: (o) => {
      const T = o.fn[0].toUpperCase() + o.fn.slice(1);
      return `import Foundation\n\n${header("//", o)}\n\nstruct ${T}Result {\n    let ok: Bool\n    let message: String\n}\n\n/// Checks "${lit(o.item)}" for one input.\n/// Never crashes: a problem becomes a friendly message.\nfunc ${o.fn}(_ input: String) -> ${T}Result {\n    let value = input.trimmingCharacters(in: .whitespacesAndNewlines)\n    guard value.isEmpty == false else {\n        return ${T}Result(ok: false, message: "Nothing to check yet.")\n    }\n    return ${T}Result(ok: true, message: "Ready: \\(value)")\n}\n`;
    },
    testFile: (o) =>
      `import XCTest\n@testable import ${pascal(o.app)}\n\nfinal class ${pascal(o.app)}Tests: XCTestCase {\n${o.tests
        .map(
          (t) =>
            `    // ${t.item}\n    func test${t.fn[0].toUpperCase() + t.fn.slice(1)}NormalInput() {\n        XCTAssertTrue(${t.fn}("sample").ok)\n    }\n\n    func test${t.fn[0].toUpperCase() + t.fn.slice(1)}EmptyInput() {\n        XCTAssertFalse(${t.fn}("  ").ok)\n    }`,
        )
        .join("\n\n")}\n}\n`,
  },
  android: {
    home: (files) => find(files, /HomeScreen\.kt$/) ?? find(files, /\.kt$/),
    listOpen: /Column\(.*\) \{\s*$/,
    listClose: /^\s*\}\s*$/,
    featurePath: (_f, fn) => `app/src/main/java/com/example/app/feature/${fn[0].toUpperCase() + fn.slice(1)}.kt`,
    testPath: (_f, name) => `app/src/test/java/com/example/app/${pascal(name)}Test.kt`,
    importLine: (fn) => `import com.example.app.feature.${fn}`,
    useLine: (fn, sample) => `Text(${fn}("${lit(sample)}").message)`,
    featureFile: (o) => {
      const T = o.fn[0].toUpperCase() + o.fn.slice(1);
      return `package com.example.app.feature\n\n${header("//", o)}\n\ndata class ${T}Result(val ok: Boolean, val message: String)\n\n/** Checks "${lit(o.item)}" for one input. Never crashes: a problem becomes a friendly message. */\nfun ${o.fn}(input: String): ${T}Result {\n    val value = input.trim()\n    if (value.isEmpty()) return ${T}Result(ok = false, message = "Nothing to check yet.")\n    return ${T}Result(ok = true, message = "Ready: $value")\n}\n`;
    },
    testFile: (o) =>
      `package com.example.app\n\n${o.tests.map((t) => `import com.example.app.feature.${t.fn}`).join("\n")}\nimport org.junit.Assert.assertFalse\nimport org.junit.Assert.assertTrue\nimport org.junit.Test\n\nclass ${pascal(o.app)}Test {\n${o.tests
        .map(
          (t) =>
            `    // ${t.item}\n    @Test fun ${t.fn}WorksForNormalInput() {\n        assertTrue(${t.fn}("sample").ok)\n    }\n\n    @Test fun ${t.fn}HandlesEmptyInput() {\n        assertFalse(${t.fn}("  ").ok)\n    }`,
        )
        .join("\n\n")}\n}\n`,
  },
  rn: {
    home: (files) => find(files, /^App\.tsx$/) ?? find(files, /\.tsx$/),
    listOpen: /<ScrollView .*>\s*$/,
    listClose: /^\s*<\/ScrollView>\s*$/,
    featurePath: (_f, fn) => `lib/${fn}.ts`,
    testPath: (_f, name) => `__tests__/${camel(name)}.test.ts`,
    importLine: (fn) => `import { ${fn} } from "./lib/${fn}";`,
    useLine: (fn, sample) => `<Text>{${fn}("${lit(sample)}").message}</Text>`,
    featureFile: (o) => {
      const T = o.fn[0].toUpperCase() + o.fn.slice(1);
      return `${header("//", o)}\n\nexport type ${T}Result = { ok: boolean; message: string };\n\n/** Checks "${lit(o.item)}" for one input. Never throws: a problem becomes a friendly message. */\nexport function ${o.fn}(input: string): ${T}Result {\n  const value = input.trim();\n  if (!value) return { ok: false, message: "Nothing to check yet." };\n  return { ok: true, message: \`Ready: \${value}\` };\n}\n`;
    },
    testFile: (o) =>
      `${o.tests.map((t) => `import { ${t.fn} } from "../lib/${t.fn}";`).join("\n")}\n\n${o.tests
        .map(
          (t) =>
            `describe("${lit(t.item)}", () => {\n  it("works for a normal input", () => {\n    expect(${t.fn}("sample").ok).toBe(true);\n  });\n  it("gives a friendly message for empty input", () => {\n    expect(${t.fn}("  ").ok).toBe(false);\n  });\n});`,
        )
        .join("\n\n")}\n`,
  },
};
