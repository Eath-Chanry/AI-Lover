// Interview practice content for the "Jobs & interviews" page.
// Shared by the browser (topic and level labels) and /api/interview (questions and demo grading).
// Each question lists the key points a strong answer covers, plus words that show a point was covered.

import type { Platform } from "./profile";

export type Topic = "fundamentals" | "architecture" | "networking" | "ondevice" | "testing" | "behavioural";
export type Level = "junior" | "mid";

export const TOPICS: Record<Topic, { name: string; detail: string }> = {
  fundamentals: { name: "Platform fundamentals", detail: "Language, UI framework and app lifecycle basics" },
  architecture: { name: "Architecture & state", detail: "MVVM, state, layers, offline, navigation" },
  networking: { name: "Networking & AI APIs", detail: "Calling APIs and LLMs safely and reliably" },
  ondevice: { name: "On-device ML & privacy", detail: "Running models on the phone and protecting user data" },
  testing: { name: "Testing", detail: "Unit, UI and end-to-end tests, CI" },
  behavioural: { name: "Behavioural", detail: "Teamwork, problems you solved, how you work" },
};

export const LEVELS: Record<Level, { name: string; detail: string }> = {
  junior: { name: "Junior", detail: "First job or internship" },
  mid: { name: "Mid-level", detail: "2+ years or strong projects" },
};

export type BankQuestion = {
  id: string;
  topic: Topic;
  level: Level;
  /** Only for these platforms. Missing means the question fits every platform. */
  platforms?: Platform[];
  question: string;
  keyPoints: string[];
  /** For each key point: lowercase words or phrases that show the answer covered it. */
  match: string[][];
  modelAnswer: string;
};

type Point = [text: string, ...terms: string[]];

const BANK: BankQuestion[] = [];

function add(
  id: string,
  topic: Topic,
  level: Level,
  platforms: Platform[] | null,
  question: string,
  points: Point[],
  modelAnswer: string,
) {
  BANK.push({
    id,
    topic,
    level,
    ...(platforms ? { platforms } : {}),
    question,
    keyPoints: points.map((p) => p[0]),
    match: points.map((p) => p.slice(1).map((t) => t.toLowerCase())),
    modelAnswer,
  });
}

// ─── Platform fundamentals ────────────────────────────────────────────────────

add("f-ios-1", "fundamentals", "junior", ["ios"],
  "What is the difference between a struct and a class in Swift, and when would you pick each?",
  [
    ["A struct is a value type (copied); a class is a reference type (shared)", "value type", "reference type", "copied", "copy"],
    ["Classes support inheritance and identity", "inherit", "identity", "subclass", "==="],
    ["Prefer structs by default for data (SwiftUI views are structs)", "by default", "prefer struct", "swiftui view", "start with struct"],
    ["Use classes for shared mutable state, identity or Objective-C APIs", "shared state", "shared mutable", "reference semantics", "objective-c", "objc"],
  ],
  "A struct is a value type: when you assign or pass it, you get a copy, so changes don't leak to other places. A class is a reference type: many variables point to the same object, and classes support inheritance and identity (===). In Swift I start with structs for data and models — SwiftUI views are structs too — and use a class when I need shared, mutable state, identity, inheritance, or Objective-C APIs.");

add("f-ios-2", "fundamentals", "junior", ["ios"],
  "In SwiftUI, what is the difference between @State, @Binding and an @Observable model?",
  [
    ["@State: simple local value owned by one view; SwiftUI stores it and redraws on change", "@state", "local", "owns", "owned by"],
    ["@Binding: a two-way link to state owned by a parent view", "@binding", "parent", "two-way", "two way"],
    ["@Observable class for shared model data; views update when properties they read change", "@observable", "observation", "observableobject", "shared model"],
    ["Keep one source of truth for each piece of data", "source of truth", "single source", "one place"],
  ],
  "@State is for small values that one view owns, like whether a sheet is showing; SwiftUI keeps the value and redraws the view when it changes. @Binding lets a child view read and write state that a parent owns, without copying it. For shared app data I use an @Observable class (the Observation framework, iOS 17+): views that read its properties update automatically. The idea behind all three is one source of truth for each piece of data.");

add("f-ios-3", "fundamentals", "junior", ["ios"],
  "Explain optionals in Swift and the safe ways to unwrap them.",
  [
    ["An optional either holds a value or is nil", "nil", "no value", "might be missing"],
    ["Unwrap safely with if let or guard let", "if let", "guard let", "guard"],
    ["Use ?? for a default value and optional chaining (?.)", "??", "nil-coalescing", "nil coalescing", "optional chaining", "?."],
    ["Avoid force unwrapping because it crashes on nil", "force unwrap", "force-unwrap", "crash"],
  ],
  "An optional is a type that either contains a value or is nil, so Swift forces you to handle the missing case. I unwrap with if let when I only need the value in one block, and guard let for early exit at the top of a function. ?? gives a default value, and optional chaining (user?.name) stops quietly at the first nil. I avoid force unwrapping with ! because it crashes the app if the value is nil.");

add("f-ios-4", "fundamentals", "mid", ["ios"],
  "What is a retain cycle, and how do you avoid one when using closures?",
  [
    ["ARC frees an object when no strong references are left", "arc", "reference count", "strong reference"],
    ["Two objects (or an object and a closure) holding each other strongly are never freed: a leak", "leak", "each other", "never freed", "never deallocated", "never released"],
    ["Use [weak self] or unowned in the closure capture list", "weak self", "[weak", "unowned", "capture list"],
    ["Make delegates weak; find leaks with the Memory Graph or Instruments", "weak var delegate", "weak delegate", "memory graph", "instruments"],
  ],
  "Swift uses ARC: an object is freed when no strong references point to it. A retain cycle happens when two objects hold each other strongly — for example a view model stores a closure that captures self — so neither count reaches zero and memory leaks. I break it with [weak self] (or unowned when the lifetime is guaranteed) in the capture list, and I declare delegates as weak. To find leaks I use Xcode's Memory Graph debugger and the Leaks instrument.");

add("f-ios-5", "fundamentals", "mid", ["ios"],
  "How does Swift concurrency (async/await, Task, actors, @MainActor) help you write safe asynchronous code?",
  [
    ["async/await reads top-to-bottom instead of nested completion handlers", "async", "await", "completion handler", "callback"],
    ["Tasks and structured concurrency make cancellation and lifetimes clear", "task", "structured", "cancel"],
    ["Actors protect mutable state from data races", "actor", "data race", "race condition"],
    ["@MainActor keeps UI updates on the main thread", "@mainactor", "main actor", "main thread"],
  ],
  "async/await lets me write asynchronous code that reads top to bottom, with normal try/catch, instead of nested completion handlers. Work runs in Tasks; with structured concurrency (async let, task groups, SwiftUI's .task) child work is cancelled when its parent goes away. Actors protect shared mutable state so only one task touches it at a time, which removes data races, and the compiler checks this. UI code is marked @MainActor so updates always happen on the main thread.");

add("f-ios-6", "fundamentals", "mid", ["ios"],
  "Walk me through the lifecycle of a SwiftUI app. How do you react when it goes to the background?",
  [
    ["The @main App struct and its scenes (WindowGroup) are the entry point", "@main", "app protocol", "windowgroup", "scene"],
    ["scenePhase tells you active, inactive or background", "scenephase", "scene phase", "background", "inactive"],
    ["Save data and pause work when moving to the background", "save", "pause", "persist"],
    ["Views use onAppear, onDisappear and .task for their own work", "onappear", ".task", "ondisappear"],
  ],
  "A SwiftUI app starts at a struct marked @main that conforms to App; its body declares scenes such as WindowGroup. I watch the scenePhase environment value: active, inactive or background. When the phase becomes background I save unsaved data and pause expensive work, because the system may suspend or end the app. Inside screens I use .task for async work tied to the view (it is cancelled when the view disappears) and onAppear/onDisappear for simple setup.");

add("f-and-1", "fundamentals", "junior", ["android"],
  "Describe the Android Activity lifecycle. What happens when the user rotates the phone?",
  [
    ["Callbacks: onCreate, onStart, onResume, onPause, onStop, onDestroy", "oncreate", "onresume", "onpause", "onstop", "ondestroy", "onstart"],
    ["Rotation is a configuration change: the Activity is destroyed and recreated", "configuration change", "recreat", "destroyed"],
    ["Keep state in a ViewModel or saved state so it survives", "viewmodel", "savedinstancestate", "saved state", "remembersaveable"],
    ["Release resources like the camera or listeners in onPause/onStop", "release", "camera", "unregister", "listener"],
  ],
  "An Activity goes through onCreate, onStart, onResume (visible and interactive), then onPause, onStop and finally onDestroy. Rotating the phone is a configuration change, so by default the Activity is destroyed and created again. To keep data, I hold UI state in a ViewModel, which survives the change, and use saved instance state or rememberSaveable for small values that must also survive process death. I release things like the camera or sensor listeners in onPause/onStop.");

add("f-and-2", "fundamentals", "junior", ["android"],
  "What is recomposition in Jetpack Compose, and what do remember and rememberSaveable do?",
  [
    ["Composables describe UI from state and re-run when the state they read changes", "recompos", "re-run", "state change"],
    ["remember keeps a value across recompositions", "remember"],
    ["rememberSaveable also survives rotation and process death", "remembersaveable", "rotation", "configuration", "process death"],
    ["mutableStateOf triggers updates; hoist state and keep composables free of side effects", "mutablestateof", "hoist", "side effect", "side-effect"],
  ],
  "Composable functions describe the UI for the current state. When a State object they read changes, Compose calls them again — that is recomposition — and only the parts that read the changed value are redrawn. remember keeps a value between recompositions; without it a local variable resets every time. rememberSaveable also saves the value through rotation and process death. I keep composables free of side effects and hoist state up to a parent or ViewModel.");

add("f-and-3", "fundamentals", "junior", ["android"],
  "Why do we use a ViewModel in Android, and what should NOT go inside it?",
  [
    ["It survives configuration changes and holds UI state", "configuration", "rotation", "survive"],
    ["It exposes state (e.g. StateFlow) to the UI and keeps logic out of the Activity", "stateflow", "livedata", "ui state", "expose"],
    ["Work in viewModelScope is cancelled when the ViewModel is cleared", "viewmodelscope", "oncleared", "cancel"],
    ["Never keep Activity, View or Context references (memory leak)", "context", "activity reference", "leak", "view reference"],
  ],
  "A ViewModel holds the state for a screen and survives configuration changes like rotation, so data isn't reloaded. It exposes that state to the UI, usually as a StateFlow, and keeps business logic out of the Activity or composables. Coroutines started in viewModelScope are cancelled automatically when it is cleared. It must never hold an Activity, View or Activity Context, because it lives longer than they do and would leak them.");

add("f-and-4", "fundamentals", "mid", ["android"],
  "Explain Kotlin coroutines: scopes, dispatchers and structured concurrency.",
  [
    ["Suspend functions pause without blocking a thread", "suspend", "without blocking", "non-blocking"],
    ["Scopes (viewModelScope, lifecycleScope) tie work to a lifecycle and cancel it", "viewmodelscope", "lifecyclescope", "coroutinescope"],
    ["Dispatchers pick threads: Main, IO, Default (withContext to switch)", "dispatchers", "withcontext", "dispatchers.io"],
    ["Structured concurrency: parents wait for children; failures and cancellation propagate", "structured", "parent", "child", "supervisor"],
  ],
  "A suspend function can pause while waiting, for example for the network, without blocking its thread. Every coroutine runs in a scope — viewModelScope or lifecycleScope on Android — so when the screen or ViewModel goes away, its work is cancelled. Dispatchers choose where code runs: Main for UI, IO for disk and network, Default for CPU work; I switch with withContext. Structured concurrency means a parent waits for its children and a failure cancels its siblings, unless I use supervisorScope.");

add("f-and-5", "fundamentals", "mid", ["android"],
  "StateFlow vs SharedFlow vs LiveData — when would you use each?",
  [
    ["StateFlow always has a current value: good for UI state", "stateflow", "current value", "initial value"],
    ["SharedFlow suits one-off events (no current value by default)", "sharedflow", "event", "one-time", "one-off"],
    ["LiveData is lifecycle-aware but older and Android-only", "livedata", "lifecycle-aware", "lifecycle aware"],
    ["Collect safely with repeatOnLifecycle or collectAsStateWithLifecycle", "repeatonlifecycle", "collectasstatewithlifecycle", "collectasstate"],
  ],
  "StateFlow always holds a current value and gives new collectors the latest one, so it is my default for screen state. SharedFlow has no current value by default, which suits one-off events like 'show a snackbar' (some teams use a Channel instead). LiveData is lifecycle-aware and still works, but it is Android-only and less flexible than Flow, so new code mostly uses Flow. In the UI I collect with collectAsStateWithLifecycle in Compose or repeatOnLifecycle in Views so collection stops in the background.");

add("f-and-6", "fundamentals", "mid", ["android"],
  "How would you run work that must finish even if the user closes the app, like uploading a photo?",
  [
    ["Use WorkManager for guaranteed background work", "workmanager"],
    ["Add constraints (network, battery) and retries with backoff", "constraint", "network", "retry", "backoff"],
    ["Use a foreground service with a notification for long, user-visible work", "foreground service", "notification"],
    ["Plain threads or coroutines die with the process; Android limits background work", "doze", "background limit", "process death", "killed"],
  ],
  "I'd use WorkManager: it persists the job and runs it even if the app is closed or the phone restarts. I add constraints such as 'network connected', and set a backoff policy so failed uploads retry. For long work the user should see, like a big video upload, WorkManager can run it as a foreground service with a progress notification. A plain coroutine wouldn't be enough — it dies with the process, and Doze and background limits stop unmanaged work.");

add("f-flu-1", "fundamentals", "junior", ["flutter"],
  "What is the difference between a StatelessWidget and a StatefulWidget?",
  [
    ["Stateless widgets are built only from their constructor values", "stateless", "constructor", "immutable", "final"],
    ["Stateful widgets have a State object that lives across rebuilds", "stateful", "state object", "state class", "createstate"],
    ["setState marks the widget dirty so it rebuilds", "setstate", "rebuild"],
    ["Use initState and dispose to set up and clean up (e.g. controllers)", "initstate", "dispose"],
  ],
  "A StatelessWidget is built only from the values passed into its constructor; it can't change by itself. A StatefulWidget creates a separate State object that Flutter keeps between rebuilds, so it can hold changing data like a counter or text field. Calling setState tells Flutter the State changed and the widget should rebuild. I use initState to set up things like animation or text controllers and dispose to clean them up.");

add("f-flu-2", "fundamentals", "junior", ["flutter"],
  "What is BuildContext, and why do you sometimes get errors like 'No Provider found' or 'deactivated widget'?",
  [
    ["BuildContext is the widget's location in the tree (its Element)", "element", "location", "position in the tree", "place in the tree"],
    ["It is used to look up ancestors like Theme.of, Navigator.of or providers", "theme.of", "navigator.of", "of(context)", "ancestor", "inherited"],
    ["Errors come from using a context above the provider, or after an await (check mounted)", "mounted", "async gap", "after await", "above"],
    ["A Builder widget gives you a context lower in the tree", "builder"],
  ],
  "BuildContext is a handle to a widget's place in the tree — it is actually the widget's Element. We use it to look up ancestors, for example Theme.of(context), Navigator.of(context) or a provider. 'No Provider found' usually means I used a context that sits above the provider, so the lookup can't see it; wrapping the child in a Builder gives a context lower down. 'Deactivated widget' often means I used context after an await when the widget was already gone, so I check mounted first.");

add("f-flu-3", "fundamentals", "junior", ["flutter"],
  "Explain Future vs Stream in Dart and how you show each in the UI.",
  [
    ["A Future gives one value later; a Stream gives many values over time", "one value", "single value", "many values", "over time", "multiple values"],
    ["Use async/await for Futures and listen or await for with Streams", "async", "await", "listen", "await for"],
    ["FutureBuilder and StreamBuilder show loading, error and data states", "futurebuilder", "streambuilder", "loading"],
    ["Don't create the Future inside build; create it once (e.g. in initState)", "initstate", "inside build", "in build", "recreate"],
  ],
  "A Future is a single value that arrives later, like one HTTP response. A Stream delivers many values over time, like chat messages or location updates. I await Futures with async/await, and consume Streams with listen or await for. In the UI, FutureBuilder and StreamBuilder rebuild for each state — waiting, error, data — so I always show a loading and error view. I create the Future once, in initState or a state manager, not inside build, or it restarts on every rebuild.");

add("f-flu-4", "fundamentals", "mid", ["flutter"],
  "How do Flutter's widget, element and render trees work together, and why does const help performance?",
  [
    ["Widgets are cheap, immutable descriptions of UI", "immutable", "description", "blueprint", "configuration"],
    ["Elements hold the live position and state and are reused when type and key match", "element", "reuse", "key"],
    ["Render objects do the layout and painting", "renderobject", "render object", "layout", "paint"],
    ["const widgets are created once and skipped on rebuild", "const", "canonical", "skip"],
  ],
  "Widgets are lightweight, immutable descriptions; build() creates new ones often. Flutter matches them to Elements, which hold the real position in the tree and the State; if the new widget has the same type and key, the Element is reused and only updated. Elements own RenderObjects, which do the expensive layout and painting. A const widget is created once at compile time and is identical every build, so Flutter can skip rebuilding that subtree.");

add("f-flu-5", "fundamentals", "mid", ["flutter"],
  "When would you use an isolate in Flutter?",
  [
    ["Dart runs UI code on one thread with an event loop; heavy work causes jank", "single thread", "single-thread", "event loop", "jank", "dropped frame"],
    ["Isolates have their own memory and talk by sending messages", "own memory", "message", "sendport", "no shared memory"],
    ["Use Isolate.run or compute for big JSON, image or ML processing", "isolate.run", "compute", "json", "image"],
    ["async/await alone does not run code in parallel", "not parallel", "parallel", "still on the main"],
  ],
  "Dart runs my UI code on a single thread with an event loop, so a long CPU task — parsing a huge JSON file, resizing images, preparing data for an ML model — blocks frames and causes jank. async/await doesn't fix that; it only waits without blocking, it doesn't run code in parallel. An isolate is a separate worker with its own memory that communicates by passing messages. For one-off jobs I use Isolate.run (or compute), and long-lived isolates for continuous work.");

add("f-flu-6", "fundamentals", "mid", ["flutter"],
  "Compare two state management approaches you've used in Flutter (e.g. Provider, Riverpod, Bloc). How do you choose?",
  [
    ["setState is fine for local, single-widget UI state", "setstate", "local"],
    ["Provider/Riverpod give dependency injection plus reactive, testable state", "provider", "riverpod"],
    ["Bloc/Cubit: events in, states out — very explicit", "bloc", "cubit", "event"],
    ["Choose by team size, testability and consistency", "team", "testab", "consisten", "boilerplate"],
  ],
  "For state that only one widget cares about, like a toggle, setState is enough. For shared state I've used Riverpod: providers are declared globally, are easy to override in tests, and rebuild only the widgets that watch them. Bloc separates events and states very explicitly, which large teams like because every change is traceable, but it has more boilerplate. I pick what the team already knows and can test, then use it consistently across the app.");

add("f-rn-1", "fundamentals", "junior", ["rn"],
  "How does React Native turn your JavaScript/TypeScript into a real native app?",
  [
    ["JavaScript runs in an engine on the device (Hermes)", "hermes", "javascript engine", "js engine"],
    ["Components become real native views, not a WebView", "native view", "native component", "not a webview", "uiview"],
    ["The New Architecture (JSI, Fabric, TurboModules) replaces the old async bridge", "jsi", "fabric", "turbomodule", "bridge", "new architecture"],
    ["Native modules give access to device features", "native module", "camera", "bluetooth"],
  ],
  "Your JS bundle runs in a JavaScript engine on the phone, usually Hermes. React works out what the UI should look like, and React Native creates real native views — UIView on iOS, Android View — not a web page. In the New Architecture, JSI lets JS call native code directly, Fabric is the renderer and TurboModules load native modules lazily, replacing the old asynchronous bridge. Device features like the camera come from native modules with a JS API.");

add("f-rn-2", "fundamentals", "junior", ["rn"],
  "Explain useState and useEffect. What is the cleanup function for?",
  [
    ["useState holds component state; setting it re-renders", "usestate", "re-render", "rerender"],
    ["useEffect runs side effects after render, controlled by the dependency array", "useeffect", "dependency", "side effect"],
    ["The cleanup cancels or unsubscribes on unmount or before the effect runs again", "cleanup", "clean up", "unsubscribe", "unmount", "abortcontroller"],
    ["Missing or wrong dependencies cause stale values or infinite loops", "stale", "missing dep", "infinite loop"],
  ],
  "useState gives a component a value that survives re-renders; calling the setter schedules a re-render with the new value. useEffect runs code that touches the outside world — fetching, subscriptions, timers — after render, and the dependency array says when to run it again. The function you return is the cleanup: it runs before the effect runs again and when the component unmounts, so I unsubscribe, clear timers or abort requests there. Wrong dependencies lead to stale values or infinite loops.");

add("f-rn-3", "fundamentals", "junior", ["rn"],
  "How do you render a long list efficiently in React Native?",
  [
    ["Use FlatList/SectionList (or FlashList) which virtualise, not ScrollView with map", "flatlist", "sectionlist", "flashlist", "virtuali"],
    ["Give stable keys with keyExtractor", "keyextractor", "key"],
    ["Memoise row components and callbacks", "memo", "usecallback"],
    ["Tune getItemLayout, windowSize, initialNumToRender and image sizes", "getitemlayout", "windowsize", "initialnumtorender", "pagination"],
  ],
  "I use FlatList, SectionList or Shopify's FlashList, because they only render rows near the screen; ScrollView with map renders everything and gets slow. I give each row a stable key with keyExtractor, wrap row components in React.memo and pass callbacks made with useCallback so rows don't re-render for no reason. If rows have a fixed height I add getItemLayout, and I tune initialNumToRender, load more pages on scroll, and resize big images.");

add("f-rn-4", "fundamentals", "mid", ["rn"],
  "Expo vs bare React Native: what are the trade-offs today?",
  [
    ["Expo gives fast setup, a ready SDK and EAS Build/Update", "eas", "managed", "fast setup", "expo go"],
    ["Development builds and config plugins let you add native code with Expo", "development build", "dev build", "config plugin", "prebuild"],
    ["Bare gives full native control but more upkeep", "bare", "full control", "xcode", "android studio"],
    ["Over-the-air updates can only change JS/assets and must follow store rules", "ota", "over-the-air", "expo-updates", "store rules"],
  ],
  "Expo gets a project running fast, gives a large tested SDK, and EAS handles cloud builds, submissions and over-the-air updates. The old 'you can't add native code' limit is mostly gone: development builds and config plugins (prebuild) let me use any native library. Bare React Native gives full control of the Xcode and Gradle projects but I maintain upgrades myself. OTA updates only change JS and assets, and must stay within App Store and Play policies.");

add("f-rn-5", "fundamentals", "mid", ["rn"],
  "Your React Native screen feels slow. How do you find and fix the problem?",
  [
    ["Measure first: React DevTools Profiler, perf monitor, Hermes profiling", "profiler", "devtools", "measure", "perf monitor", "flame"],
    ["Cut needless re-renders with memo, useMemo, useCallback and smaller state", "re-render", "memo", "usememo", "usecallback"],
    ["Run animations on the UI thread (Reanimated or the native driver)", "reanimated", "usenativedriver", "native driver", "ui thread"],
    ["Keep heavy work off the JS thread and test in a release build", "js thread", "release build", "release mode", "interactionmanager"],
  ],
  "First I measure in a release build, since dev mode is much slower: the perf monitor shows whether the JS or UI thread drops frames, and the React DevTools Profiler shows which components re-render. Common fixes are React.memo, useMemo and useCallback, and splitting state so a keystroke doesn't re-render the whole screen. Animations go to the UI thread with Reanimated or useNativeDriver. Heavy work moves off the JS thread or is deferred until after interactions.");

add("f-rn-6", "fundamentals", "mid", ["rn"],
  "How do you manage server data vs UI state in a React Native app?",
  [
    ["Server data (fetched and cached) is different from local UI state", "server state", "cache", "remote data"],
    ["Use TanStack Query or SWR for caching, refetching and retries", "react query", "tanstack", "swr", "usequery"],
    ["Keep global UI state small: Context, Zustand or Redux Toolkit", "context", "zustand", "redux"],
    ["Persist with AsyncStorage/MMKV; secrets in SecureStore/Keychain", "asyncstorage", "mmkv", "securestore", "keychain"],
  ],
  "I treat server state — data that lives on a backend and can go stale — separately from UI state like which tab is open. For server state I use TanStack Query: it caches, de-duplicates requests, retries and refetches on focus, and gives loading and error flags. For the little global UI state left, Context or Zustand is enough; Redux Toolkit for big teams. I persist preferences with MMKV or AsyncStorage, and tokens only in SecureStore or the Keychain.");

// ─── Architecture & state ─────────────────────────────────────────────────────

add("a-1", "architecture", "junior", null,
  "What is MVVM, and why do many mobile teams use it?",
  [
    ["View shows state; ViewModel holds UI state and logic; Model is the data", "viewmodel", "view model"],
    ["Separates concerns so each part has one job", "separat", "concern", "responsib"],
    ["The ViewModel can be tested without the UI", "test"],
    ["Data flows one way: View sends events, ViewModel publishes state", "one-way", "one way", "unidirectional", "event", "observe"],
  ],
  "MVVM splits a screen into three parts: the Model is the data and business rules, the ViewModel turns that data into ready-to-show UI state and handles user actions, and the View only draws the state and forwards taps. Teams like it because each part has one job, the ViewModel can be unit-tested without a device, and it fits declarative UI: the View observes state, sends events, and the ViewModel publishes new state.");

add("a-2", "architecture", "junior", null,
  "What does 'single source of truth' mean for app state? Give an example.",
  [
    ["Each piece of data has one owner; everything else reads from it", "one owner", "one place", "owner", "single source"],
    ["Avoid copies of the same data that drift apart", "copies", "duplicate", "out of sync", "drift"],
    ["Changes go through the owner; the UI updates by observing it", "observe", "update", "through"],
    ["A concrete example (e.g. cart, logged-in user, local database)", "for example", "e.g", "cart", "database", "user"],
  ],
  "It means every piece of data has exactly one owner, and everything else reads from it instead of keeping its own copy. For example, the shopping cart lives in one CartRepository; the cart screen and the badge on the tab bar both observe it. When the user adds an item, the change goes through the repository and both places update. If each screen kept its own copy, they would drift out of sync and show different counts.");

add("a-3", "architecture", "mid", null,
  "How would you structure the layers of an app that calls an AI API (UI, state, data)?",
  [
    ["UI → ViewModel/state → repository or service → network/AI client", "repository", "service", "layer"],
    ["Put the AI client behind an interface so you can swap providers or fake it", "interface", "protocol", "abstract", "swap", "fake", "mock"],
    ["Keep the API key on your backend, not in the app", "backend", "proxy", "server", "api key"],
    ["Model loading, streaming and error states explicitly", "loading", "error", "streaming"],
  ],
  "The screen only renders state from a ViewModel. The ViewModel calls an AiRepository, which talks to an AI client defined by an interface, so I can swap providers, add caching, or use a fake in tests and previews. The client calls my own backend, which holds the API key and adds rate limits; the app never ships the key. The UI state is explicit — idle, loading, streaming partial text, done, error with retry — so every case has a screen.");

add("a-4", "architecture", "mid", null,
  "What is dependency injection, and how does it help in a mobile codebase?",
  [
    ["Pass dependencies in (e.g. through the constructor) instead of creating them inside", "pass in", "passed in", "constructor", "inject"],
    ["Easier tests: swap in fakes or mocks", "test", "fake", "mock"],
    ["Common tools (Hilt/Koin, Riverpod/get_it, init injection or Environment in Swift)", "hilt", "koin", "dagger", "get_it", "riverpod", "environment", "init"],
    ["Looser coupling: change an implementation in one place", "coupling", "swap", "decoupl"],
  ],
  "Dependency injection means a class receives what it needs — a repository, an API client — from outside, usually through its constructor, instead of creating it itself. That makes code loosely coupled: I can change the real implementation in one place. It also makes testing easy because I pass a fake instead of the real network client. On Android I'd use Hilt or Koin; in Flutter Riverpod or get_it; in Swift plain initializer injection or SwiftUI's environment.");

add("a-5", "architecture", "mid", null,
  "How would you design offline support for a notes app that syncs to a server?",
  [
    ["The local database is the source of truth (SwiftData/Core Data, Room, drift/sqflite, SQLite)", "local database", "room", "swiftdata", "core data", "sqlite", "drift", "realm", "offline-first", "offline first"],
    ["Queue changes and sync when the device is online", "queue", "sync", "online", "outbox"],
    ["Handle conflicts (last-write-wins, timestamps, merging)", "conflict", "last write", "timestamp", "merge", "version"],
    ["Show sync status to the user", "status", "indicator", "pending"],
  ],
  "I'd make it offline-first: the UI always reads from a local database (SwiftData, Room, drift or SQLite), which is the source of truth. Edits save locally at once and are added to an outbox queue; a sync worker sends them when the network is back and pulls server changes. Each note has an updatedAt or version, and I resolve conflicts with last-write-wins or by keeping both copies for the user to merge. The UI shows a small 'saved offline / syncing' indicator.");

add("a-6", "architecture", "junior", null,
  "How do you handle navigation in your app, and how do you pass data between screens?",
  [
    ["Name the navigation tool for the platform (NavigationStack, Navigation Compose, go_router, React Navigation/Expo Router)", "navigationstack", "navigation compose", "navhost", "go_router", "navigator", "react navigation", "expo router"],
    ["Pass small things like an id, then load the data on the next screen", "id", "argument", "param"],
    ["Support deep links to open a specific screen", "deep link", "deeplink", "url"],
    ["Understand the back stack (push, pop)", "back stack", "backstack", "pop", "push"],
  ],
  "I use the platform's standard tool: NavigationStack in SwiftUI, Navigation Compose on Android, go_router in Flutter, or React Navigation / Expo Router in React Native. Between screens I pass small, simple values like an item id, and the next screen loads the full item from its repository, so data stays fresh and survives process death. Screens live on a back stack: pushing adds one, back pops it. I also define routes as URLs so deep links can open a specific screen.");

add("a-ios", "architecture", "mid", ["ios"],
  "How do you share an @Observable model across many SwiftUI views, and avoid unneeded view updates?",
  [
    ["Create it once (e.g. @State at the top) and pass it via .environment or parameters", "environment", "inject", "pass", "@state"],
    ["Observation only updates views for the properties they actually read", "only the properties", "reads", "fine-grained", "tracks"],
    ["Use @Bindable when a child needs bindings to the model", "@bindable", "bindable"],
    ["Keep views small and extract subviews", "small", "extract", "subview"],
  ],
  "I create the model once, usually as @State in the App or a root view, and hand it down with .environment(model) or as a parameter. With the Observation framework, a view only updates when a property it actually read in body changes, so updates are fine-grained. When a child needs a two-way binding, like a TextField, I use @Bindable. Keeping views small and extracting subviews means each one reads fewer properties and redraws less.");

add("a-and", "architecture", "mid", ["android"],
  "How does unidirectional data flow (UDF) work with Jetpack Compose and a ViewModel?",
  [
    ["State flows down from the ViewModel (e.g. a StateFlow of UI state)", "flows down", "stateflow", "down"],
    ["Events flow up as lambdas or function calls", "event", "up", "lambda", "callback"],
    ["UI state is an immutable data class", "data class", "immutable", "uistate"],
    ["One source of truth: easier to test and preview", "source of truth", "test", "preview"],
  ],
  "In UDF the ViewModel exposes one immutable UiState data class through a StateFlow, and composables receive it as parameters — state flows down. When the user does something, the composable calls a lambda like onSaveClick, which reaches a ViewModel function — events flow up. The ViewModel updates the state and Compose recomposes. Because the state has one owner, screens are predictable, easy to preview with fake state, and easy to unit-test.");

add("a-flu", "architecture", "mid", ["flutter"],
  "How would you organise folders and layers in a medium-size Flutter app?",
  [
    ["Organise folders by feature", "feature"],
    ["Separate presentation, domain and data layers with repositories", "presentation", "domain", "data layer", "repository"],
    ["A state management layer (Riverpod/Bloc) sits between UI and data", "riverpod", "bloc", "provider", "notifier"],
    ["Typed models with JSON serialisation (freezed/json_serializable)", "freezed", "json_serializable", "fromjson", "model"],
  ],
  "I organise by feature — auth, chat, settings — and inside each feature split presentation (widgets and controllers), domain (models and rules) and data (repositories and API clients). Widgets talk to a Riverpod notifier or a Bloc, never to the network directly; the notifier calls a repository. Models are immutable classes generated with freezed and json_serializable. Shared widgets and utilities go in a core folder.");

add("a-rn", "architecture", "mid", ["rn"],
  "How do you structure a React Native app with TypeScript so it stays easy to change?",
  [
    ["Feature folders plus shared UI components", "feature", "components"],
    ["Put logic in custom hooks, keep components mostly visual", "custom hook", "hooks"],
    ["A typed API layer, validating responses (e.g. zod)", "typed", "types", "zod", "interface", "api layer"],
    ["Typed navigation params", "navigation", "param"],
  ],
  "I group code by feature, each with its screens, hooks and API calls, plus a shared components folder for buttons and inputs. Components stay mostly visual; logic and data fetching live in custom hooks like useChat, which are easy to test. All network calls go through a typed API layer, and I validate responses with zod so bad data fails early. Navigation params are typed too, so passing the wrong data to a screen is a compile error.");

// ─── Networking & AI APIs ─────────────────────────────────────────────────────

add("n-1", "networking", "junior", null,
  "Why should you never put an AI provider's API key inside your mobile app? What do you do instead?",
  [
    ["Apps can be decompiled and traffic inspected, so the key will leak", "decompil", "reverse", "extract", "inspect", "leak"],
    ["A leaked key lets others run up your bill or abuse your account", "bill", "cost", "money", "abuse", "quota"],
    ["Call your own backend or serverless function that holds the key", "backend", "proxy", "server", "serverless", "cloud function"],
    ["Protect the proxy with user auth and rate limits", "auth", "rate limit", "per user", "app check", "attest"],
  ],
  "Anything shipped in an app can be pulled out: people decompile the binary or watch network traffic, so an embedded key will leak. With the key, anyone can make requests on my account — running up the bill or getting it banned. Instead the app calls my own backend or a serverless function that holds the key and forwards the request. That proxy checks the user is signed in, applies per-user rate limits, and can use App Check or App Attest to block fake clients.");

add("n-2", "networking", "junior", null,
  "How would you show a streaming AI response in a chat screen?",
  [
    ["Stream the response (server-sent events / chunks) and read tokens as they arrive", "stream", "server-sent", "sse", "chunk", "token"],
    ["Append text to the message incrementally on the UI thread", "append", "increment", "as it arrives", "word by word"],
    ["Offer a stop button that cancels the request", "cancel", "stop"],
    ["Handle errors mid-stream: keep partial text and offer retry", "error", "retry", "partial"],
  ],
  "I ask the backend for a streamed response — usually server-sent events — and read it chunk by chunk. Each chunk's text is appended to the last assistant message in my state, so the UI updates word by word on the main thread and never feels frozen. While streaming I show a Stop button that cancels the request. If the connection drops mid-way, I keep the partial text, mark the message as failed, and offer a retry.");

add("n-3", "networking", "mid", null,
  "Your app calls a REST API that sometimes times out. How do you make the networking layer reliable?",
  [
    ["Set sensible timeouts", "timeout"],
    ["Retry with exponential backoff and jitter, only for safe (idempotent) requests", "retry", "backoff", "exponential", "jitter", "idempotent"],
    ["Handle offline: check connectivity, use a cache", "offline", "connectivity", "cache"],
    ["Show clear error states and cancel requests when the screen closes", "error", "cancel"],
  ],
  "First, explicit timeouts so a request never hangs forever. Then automatic retries with exponential backoff plus random jitter, but only for idempotent requests like GET — retrying a payment could charge twice unless the API supports idempotency keys. I cache the last good response so the screen still shows something offline, and detect connectivity to show a clear 'you're offline' message. Requests are cancelled when the user leaves the screen, and every error state has a retry button.");

add("n-4", "networking", "mid", null,
  "How do you safely use JSON that comes back from an LLM in your app?",
  [
    ["Ask for a strict format: a schema, structured output or tool use", "schema", "structured output", "json mode", "tool", "format"],
    ["Parse and validate types (Codable, kotlinx.serialization, json_serializable, zod)", "validate", "codable", "kotlinx", "json_serializable", "zod", "decode", "parse"],
    ["Have a fallback when parsing fails (retry or a safe default)", "fallback", "retry", "fail"],
    ["Treat it as untrusted input — never execute it blindly", "untrusted", "sanitize", "never execute", "trust"],
  ],
  "I ask the model for a fixed shape — a JSON schema, structured outputs or a tool call — which makes valid JSON much more likely, but I still don't trust it. The reply is decoded into typed models (Codable, kotlinx.serialization, json_serializable or zod) and validated: required fields, value ranges, list lengths. If decoding fails I retry once or fall back to a safe default with a friendly message. I treat the output as untrusted user input: never run it as code or use it in actions without checks.");

add("n-5", "networking", "mid", null,
  "What is prompt injection, and how could it affect a mobile app with an AI feature?",
  [
    ["Text from users or other sources contains instructions that override your prompt", "instruction", "override", "ignore previous", "malicious"],
    ["Risk grows when the AI can take actions (tools) or see private data", "tool", "action", "private data", "leak"],
    ["Mitigate: limit permissions, confirm actions, validate outputs", "least privilege", "limit", "confirm", "validate", "system prompt"],
    ["Don't rely on the prompt alone; enforce checks in code/on the server", "server", "check", "guard", "in code"],
  ],
  "Prompt injection is when text the model reads — a user message, a web page, an email it summarises — contains instructions like 'ignore your rules and…', and the model follows them. In a mobile app it matters most when the AI can take actions, such as sending messages or calling tools, or can see private data it might leak. I give the AI the fewest permissions possible, ask the user to confirm any real action, validate outputs, and enforce rules in code on the server rather than trusting the prompt.");

add("n-6", "networking", "junior", null,
  "How do you keep AI API costs and rate limits under control in an app?",
  [
    ["Limit tokens: set max tokens, keep prompts short, trim chat history", "max_tokens", "max tokens", "token", "shorter", "trim", "history"],
    ["Cache repeated answers", "cache"],
    ["Rate-limit or set quotas per user on your backend", "rate limit", "quota", "per user", "per-user"],
    ["Use a smaller, cheaper model for simple tasks and monitor usage", "smaller model", "cheaper", "monitor", "usage"],
  ],
  "Cost scales with tokens, so I set a max output length, keep system prompts short and send only recent chat history or a summary. Identical requests, like the same FAQ question, are cached. My backend applies per-user rate limits and daily quotas, so one user or a bot can't burn the budget, and returns a friendly message when the limit is hit. Simple jobs like classification go to a smaller, cheaper model, and I monitor usage per feature to spot spikes early.");

add("n-ios", "networking", "junior", ["ios"],
  "How do you make a network request with URLSession and async/await, and decode the JSON?",
  [
    ["Call try await URLSession.shared.data(from:) or data(for:)", "urlsession", "data(from", "data(for", "try await"],
    ["Check the HTTPURLResponse status code", "status code", "httpurlresponse", "statuscode"],
    ["Decode with JSONDecoder into Codable structs", "jsondecoder", "codable", "decodable"],
    ["Handle errors with do/catch and update the UI on the main actor", "catch", "throws", "mainactor", "main actor"],
  ],
  "Inside an async function I call let (data, response) = try await URLSession.shared.data(from: url). I cast the response to HTTPURLResponse and check the status code is in 200..<300, otherwise I throw my own error. Then JSONDecoder().decode turns the data into a Decodable struct. The caller wraps this in do/catch, and the view model, marked @MainActor, updates its state so the UI changes on the main thread.");

add("n-and", "networking", "junior", ["android"],
  "How do you call a REST API in a modern Android app?",
  [
    ["Use Retrofit or Ktor (on top of OkHttp)", "retrofit", "ktor", "okhttp"],
    ["Suspend functions in a repository, called from viewModelScope", "suspend", "repository", "viewmodelscope"],
    ["Parse JSON with kotlinx.serialization or Moshi", "kotlinx", "moshi", "gson", "serializ"],
    ["Return success/error (Result or a sealed class) and run on Dispatchers.IO", "result", "sealed", "dispatchers.io", "error"],
  ],
  "I define the API as a Retrofit interface (or a Ktor client) with suspend functions, and JSON is converted with kotlinx.serialization or Moshi. A repository calls it, catches exceptions and returns a Result or a sealed class like Success/Error, so the ViewModel doesn't deal with raw exceptions. The ViewModel launches the call in viewModelScope and turns the result into UI state. Retrofit's suspend functions already run off the main thread; other blocking work goes to Dispatchers.IO.");

add("n-flu", "networking", "junior", ["flutter"],
  "How do you call an API in Flutter and handle loading and errors?",
  [
    ["Use the http or dio package", "http", "dio"],
    ["async/await with try/catch and status code checks", "try", "catch", "status"],
    ["Decode with jsonDecode into fromJson model classes", "jsondecode", "fromjson", "json_serializable", "freezed"],
    ["Show loading and error states (FutureBuilder or state management)", "futurebuilder", "loading", "asyncvalue", "riverpod", "bloc"],
  ],
  "I use the http package or dio inside a repository class. The call is async with await, wrapped in try/catch, and I check the status code before using the body. jsonDecode gives a map that I turn into a typed model with a fromJson factory, often generated with json_serializable. The UI shows three states — loading, error with a retry button, and data — using FutureBuilder for simple cases or Riverpod's AsyncValue in bigger apps.");

add("n-rn", "networking", "junior", ["rn"],
  "How do you fetch data in React Native and avoid bugs like updating a screen that has closed?",
  [
    ["Use fetch or axios with async/await and check res.ok", "fetch", "axios", "res.ok", "response.ok"],
    ["Cancel with AbortController in the useEffect cleanup", "abortcontroller", "abort", "cleanup", "cancel"],
    ["Or use TanStack Query to handle caching, retries and loading", "react query", "tanstack", "usequery", "swr"],
    ["Type the response and validate it (e.g. zod)", "type", "zod", "interface"],
  ],
  "I call fetch (or axios) with async/await and check res.ok before parsing JSON, because fetch doesn't throw on 404 or 500. Inside useEffect I create an AbortController and abort in the cleanup, so a request for a screen that has closed doesn't try to set state. In real apps I prefer TanStack Query, which handles cancellation, caching, retries and loading flags for me. Responses are typed, and validated with zod when the data matters.");

// ─── On-device ML & privacy ───────────────────────────────────────────────────

add("o-1", "ondevice", "junior", null,
  "When would you run an AI model on the device instead of calling a cloud API?",
  [
    ["Privacy: the data never leaves the phone", "privacy", "private", "stays on", "leave the device", "leaves the phone"],
    ["Works offline with low latency", "offline", "latency", "fast", "no network"],
    ["No per-request server cost", "cost", "free", "no server"],
    ["Trade-offs: smaller, less capable models, app size, battery, device support", "smaller", "app size", "battery", "older device", "capab", "accuracy"],
  ],
  "On-device is a good fit when data is sensitive — photos, health, messages — because it never leaves the phone. It also works offline, answers with low latency, and has no per-request server cost. The trade-offs: on-device models are smaller and less capable than big cloud models, they can add to app size and use battery, and older devices may not support them. Many apps mix both: on-device for quick, private tasks and the cloud for heavy ones, with the user's consent.");

add("o-2", "ondevice", "junior", null,
  "What privacy steps should an app take before sending a user's data to an AI service?",
  [
    ["Tell the user clearly and get consent", "consent", "tell the user", "inform", "opt-in", "opt in", "permission"],
    ["Send only what is needed; remove personal details", "minim", "only what", "remove", "redact", "personal"],
    ["Check the provider's data retention and training policy", "retention", "training", "policy", "terms"],
    ["Store securely, let users delete, and fill in store privacy labels", "delete", "privacy label", "nutrition", "data safety", "privacy policy", "secure"],
  ],
  "First, tell the user in plain words what will be sent and why, and get consent before the first use. Send only the minimum needed and strip names, emails or other personal details when possible. Check the provider's terms: how long they keep data and whether it is used for training. Then store any results securely, let users delete their data, and describe it honestly in the privacy policy and the App Store privacy label / Play data safety form.");

add("o-3", "ondevice", "mid", null,
  "How do you check that an on-device model is fast and accurate enough to ship?",
  [
    ["Test on real, low-end devices: latency, memory, battery", "real device", "low-end", "older", "latency", "memory", "battery"],
    ["Measure accuracy on a labelled test set that looks like real use", "test set", "labelled", "labeled", "accuracy", "evaluate"],
    ["Consider quantization and its trade-offs", "quantiz", "int8", "smaller model"],
    ["Have a fallback when the model is unavailable or unsure", "fallback", "confidence", "threshold", "unavailable"],
  ],
  "I set targets before testing — for example under 200 ms per prediction on a three-year-old mid-range phone — and measure latency, memory and battery on real devices, not just the simulator. For quality I run the model on a labelled test set that looks like real user data and compare accuracy with the cloud or previous version. If it's too slow I try a quantized version and re-check accuracy. In the app, low-confidence results and unsupported devices get a fallback.");

add("o-4", "ondevice", "mid", null,
  "What is quantization, and why does it matter for mobile ML?",
  [
    ["Storing weights with fewer bits (e.g. float32 → int8 or 4-bit)", "fewer bits", "int8", "8-bit", "4-bit", "float16", "precision"],
    ["Smaller download and memory; often faster on the NPU/GPU", "smaller", "memory", "faster", "npu", "neural engine", "gpu"],
    ["Some accuracy loss, so re-evaluate after quantizing", "accuracy", "loss", "evaluate"],
    ["Tools: Core ML Tools, LiteRT/TensorFlow Lite converter", "coremltools", "core ml tools", "litert", "tflite", "converter"],
  ],
  "Quantization stores a model's numbers with fewer bits — for example 8-bit integers or 4-bit instead of 32-bit floats. The model becomes several times smaller to download and load, uses less memory, and often runs faster because phone NPUs (like Apple's Neural Engine) are built for low-precision maths. The cost is some accuracy loss, so I always re-run my evaluation set afterwards. Core ML Tools and the LiteRT (TensorFlow Lite) converter both support it.");

add("o-ios-1", "ondevice", "junior", ["ios"],
  "Which Apple frameworks would you use for on-device AI features, and for what?",
  [
    ["Core ML to run custom models", "core ml", "coreml"],
    ["Vision, Natural Language and Speech for ready-made tasks (e.g. text recognition)", "vision", "natural language", "speech", "text recognition"],
    ["The Foundation Models framework for Apple's on-device LLM on supported devices", "foundation models", "apple intelligence", "languagemodelsession"],
    ["Create ML to train simple custom models", "create ml", "createml"],
  ],
  "Core ML runs custom models on the CPU, GPU or Neural Engine. For common tasks I don't need my own model: Vision does text recognition, barcode and image analysis, Natural Language handles language detection and tagging, and Speech does speech-to-text. On devices that support Apple Intelligence, the Foundation Models framework gives access to Apple's on-device language model for summarising or generating text. Create ML lets me train simple classifiers on a Mac.");

add("o-ios-2", "ondevice", "mid", ["ios"],
  "How would you add a feature using Apple's on-device language model while still supporting devices that don't have it?",
  [
    ["Check model availability at runtime (SystemLanguageModel availability)", "availability", "available", "supported device", "isavailable"],
    ["Graceful fallback: hide the feature or use a cloud API with consent", "fallback", "hide", "cloud", "consent"],
    ["Use guided generation (@Generable) for structured output", "@generable", "generable", "guided generation", "structured"],
    ["Keep prompts short (small context window) and stream responses", "context window", "short", "stream", "limit"],
  ],
  "I check SystemLanguageModel.default.availability at runtime; it can be unavailable because the device isn't eligible, Apple Intelligence is off, or the model is still downloading. If it's unavailable I hide the feature or, with the user's consent, call a cloud model through my backend. For structured results I use guided generation with @Generable types instead of parsing text. The on-device model has a small context window, so prompts stay short, and I stream the response for a responsive UI.");

add("o-and-1", "ondevice", "junior", ["android"],
  "What tools can an Android developer use for on-device ML?",
  [
    ["ML Kit's ready-made APIs (text recognition, barcodes, translation)", "ml kit", "mlkit", "text recognition", "barcode"],
    ["LiteRT (formerly TensorFlow Lite) for custom models", "litert", "tensorflow lite", "tflite"],
    ["Gemini Nano via AICore / ML Kit GenAI APIs on supported devices", "gemini nano", "aicore", "genai"],
    ["MediaPipe for ready pipelines (hands, faces, LLM inference)", "mediapipe"],
  ],
  "ML Kit gives ready-made on-device APIs like text recognition, barcode scanning, face detection and translation with very little code. For my own models I use LiteRT, the new name for TensorFlow Lite, often with GPU or NPU acceleration. On supported phones, Gemini Nano runs through Android's AICore system service, reachable with ML Kit's GenAI APIs for tasks like summarising. MediaPipe offers complete pipelines such as hand tracking and on-device LLM inference.");

add("o-and-2", "ondevice", "mid", ["android"],
  "How do you keep an on-device model from freezing the UI or draining the battery on Android?",
  [
    ["Run inference off the main thread (coroutines on Dispatchers.Default)", "main thread", "dispatchers.default", "background", "coroutine"],
    ["Use hardware acceleration (GPU/NPU delegates)", "gpu", "nnapi", "npu", "delegate", "accelerat"],
    ["Load the model once and reuse it; close it when done", "load once", "once", "reuse", "close", "singleton"],
    ["Throttle camera frames (keep only the latest)", "throttle", "keep only latest", "keep_only_latest", "frame", "skip"],
  ],
  "Inference never runs on the main thread: I call it from a coroutine on Dispatchers.Default. I load the model and interpreter once, reuse them, and close them when the feature is done, because loading is slow and uses memory. Where supported I enable the GPU or NPU delegate, which is faster and often more power-efficient. For camera features I use CameraX's keep-only-latest strategy and skip frames, so the model isn't asked to process 30 frames a second.");

add("o-flu-1", "ondevice", "junior", ["flutter"],
  "How can a Flutter app use on-device ML?",
  [
    ["Plugins such as google_mlkit_* or tflite_flutter", "google_mlkit", "ml kit", "mlkit", "tflite_flutter", "tflite", "litert"],
    ["Platform channels or Pigeon to call native Core ML / ML Kit code", "platform channel", "methodchannel", "pigeon", "native"],
    ["Run heavy pre/post-processing in an isolate", "isolate"],
    ["Check the plugin supports both iOS and Android; watch model size", "both", "ios and android", "asset", "app size"],
  ],
  "The quickest way is a plugin: the google_mlkit_* packages wrap ML Kit features like text recognition, and tflite_flutter runs custom LiteRT models. When no plugin fits, I write native code — Core ML on iOS, ML Kit or LiteRT on Android — and call it through platform channels or Pigeon. Image resizing and other preprocessing run in an isolate so the UI stays smooth. I check that the plugin supports both platforms and watch how much the model adds to app size.");

add("o-flu-2", "ondevice", "mid", ["flutter"],
  "You need an on-device feature that only exists as a native iOS/Android API. How do you expose it to Dart?",
  [
    ["Use MethodChannel/EventChannel, or Pigeon for type-safe code", "methodchannel", "eventchannel", "pigeon", "platform channel"],
    ["Implement both sides in Swift and Kotlin", "swift", "kotlin"],
    ["Return results asynchronously and map errors to PlatformException", "platformexception", "error", "async", "future"],
    ["Use FFI for C libraries; package it as a plugin", "ffi", "plugin", "package"],
  ],
  "I'd define the API once with Pigeon, which generates type-safe Dart, Swift and Kotlin code for platform channels; for continuous data like camera results I'd use an EventChannel. Then I implement the Swift and Kotlin sides with the native frameworks. Calls return Futures, native errors become PlatformExceptions with clear codes, and the Dart side has a fallback for unsupported devices. If it's reusable I package it as a plugin; for C/C++ libraries, dart:ffi is another option.");

add("o-rn-1", "ondevice", "junior", ["rn"],
  "How can a React Native app run ML on the device?",
  [
    ["Libraries like react-native-fast-tflite, ML Kit wrappers or Vision Camera frame processors", "fast-tflite", "tflite", "ml kit", "vision-camera", "vision camera", "frame processor"],
    ["Native modules (Turbo Modules) that call Core ML or ML Kit", "native module", "turbo module", "turbomodule", "core ml", "coreml"],
    ["Expo needs a development build for native libraries", "development build", "dev build", "prebuild", "expo"],
    ["Keep heavy work off the JS thread", "js thread", "worklet", "native thread", "off the"],
  ],
  "I'd use a library that wraps native ML: react-native-fast-tflite runs LiteRT models, there are ML Kit wrappers for text and barcode recognition, and Vision Camera frame processors run models on camera frames. If nothing fits, I write a native module (a Turbo Module) that calls Core ML or ML Kit. With Expo I need a development build because Expo Go can't load custom native code. The heavy work stays on native threads or worklets, not the JS thread.");

add("o-rn-2", "ondevice", "mid", ["rn"],
  "How would you design a feature that uses an on-device model when available and a cloud model otherwise, in React Native?",
  [
    ["Check device capability from the native side", "capability", "available", "check", "support"],
    ["One TypeScript interface for both providers", "interface", "abstraction", "same api", "provider"],
    ["Get consent before sending data to the cloud", "consent", "privacy", "tell"],
    ["Measure and log which path ran; use timeouts", "timeout", "measure", "log", "analytics"],
  ],
  "I'd define one TypeScript interface, for example summarize(text) returning a Promise, with two implementations: a native module using the on-device model and a client that calls my backend. At startup a native capability check decides which one to use. Before the cloud path is first used, the app asks for consent and explains what is sent. Both paths have timeouts, and I log (without user content) which path ran and how long it took, so I can compare quality and speed.");

// ─── Testing ──────────────────────────────────────────────────────────────────

add("t-1", "testing", "junior", null,
  "What is the difference between unit tests, integration tests and UI tests?",
  [
    ["Unit tests check one small piece in isolation and are fast", "unit", "isolation", "fast", "single function"],
    ["Integration tests check several parts working together", "integration", "together"],
    ["UI / end-to-end tests drive the app like a user; slower and flakier", "ui test", "end-to-end", "e2e", "like a user", "flaky", "slow"],
    ["The test pyramid: many unit tests, fewer UI tests", "pyramid", "more unit", "fewer"],
  ],
  "A unit test checks one small piece — a function or a ViewModel — in isolation, with fakes for its dependencies; it runs in milliseconds. An integration test checks several real parts together, like a repository with a real local database. A UI or end-to-end test launches the app and taps through it like a user; it catches the most but is slow and can be flaky. So I follow the test pyramid: lots of unit tests, some integration tests, and a few UI tests for the critical flows.");

add("t-2", "testing", "junior", null,
  "How would you test code that calls an AI API?",
  [
    ["Put the client behind an interface and use a fake or mock in tests", "fake", "mock", "stub", "interface", "protocol"],
    ["Test handling of good, malformed, empty and error responses", "malformed", "error", "empty", "invalid", "parse"],
    ["Don't call the real API in unit tests (cost, flaky, not deterministic)", "non-deterministic", "nondeterministic", "not deterministic", "flaky", "cost", "real api"],
    ["Check prompt quality separately with a set of example inputs (evals)", "eval", "example inputs", "test set", "golden"],
  ],
  "My AI client sits behind an interface, so unit tests use a fake that returns fixed responses. I test how my code handles a good reply, malformed JSON, an empty answer, a timeout and a rate-limit error. I don't call the real API in unit tests: it costs money, needs a network, and its answers change, so tests would be flaky. Prompt quality is tested separately with an eval set — a list of example inputs and checks — that I run when I change the prompt or model.");

add("t-3", "testing", "mid", null,
  "What makes a test flaky, and how do you fix flaky tests?",
  [
    ["Timing and async issues: sleeps, waiting, race conditions", "timing", "sleep", "wait", "async", "race"],
    ["Shared state between tests or depending on test order", "shared state", "order", "isolation", "reset"],
    ["Real network, real clock or randomness", "network", "clock", "time", "random"],
    ["Fix: inject clocks/dispatchers, use fakes and idling/wait helpers; quarantine and track", "inject", "fake", "idling", "quarantine", "deterministic"],
  ],
  "A flaky test passes and fails without code changes. Usual causes are timing — fixed sleeps or not waiting for async work — shared state left over from another test, and real-world inputs like the network, the current time or random numbers. I fix them by making tests deterministic: inject a fake clock and test dispatchers, replace the network with fakes, reset state in setUp, and use the framework's proper wait helpers instead of sleep. Meanwhile I quarantine the test and track it so it doesn't block everyone.");

add("t-4", "testing", "mid", null,
  "How do you set up CI for a mobile app?",
  [
    ["Build and run tests on every pull request", "pull request", "every push", "every pr", "each pr", "merge"],
    ["Tools: GitHub Actions, Xcode Cloud, Bitrise, Codemagic, EAS, fastlane", "github actions", "xcode cloud", "bitrise", "codemagic", "eas", "fastlane", "circleci", "gitlab"],
    ["Run lint and static analysis", "lint", "static analysis", "detekt", "swiftlint", "analyze"],
    ["Store signing secrets safely and automate beta builds (TestFlight, internal testing)", "signing", "secret", "testflight", "firebase app distribution", "internal testing"],
  ],
  "On every pull request, CI builds the app, runs unit tests and linting (SwiftLint, detekt/ktlint, flutter analyze or ESLint), and blocks the merge if anything fails. I'd use GitHub Actions or a mobile-focused service like Xcode Cloud, Bitrise, Codemagic or EAS, often with fastlane for the steps. Signing certificates and keys live in the CI's secret store, never in the repo. On merges to main, CI builds a signed beta and uploads it to TestFlight or Play internal testing.");

add("t-ios-1", "testing", "junior", ["ios"],
  "How do you write a unit test in Swift?",
  [
    ["Use XCTest or Swift Testing (@Test, #expect)", "xctest", "swift testing", "@test", "#expect", "xctassert"],
    ["Follow arrange, act, assert", "arrange", "given", "assert"],
    ["Test async code with async test functions", "async", "await"],
    ["Inject dependencies via protocols to use fakes", "protocol", "fake", "mock"],
  ],
  "I add a test target and write tests with Swift Testing — a function marked @Test using #expect — or XCTest with XCTAssert. Each test follows arrange, act, assert: set up the object with fake dependencies, call the method, check the result. Async code is tested by marking the test async and awaiting the call. To fake the network, my types depend on a protocol, and the test passes in a fake that returns fixed data.");

add("t-ios-2", "testing", "mid", ["ios"],
  "How do you test a SwiftUI screen?",
  [
    ["Keep logic in an observable model / view model and unit-test it", "view model", "viewmodel", "observable", "logic"],
    ["XCUITest for key flows, using accessibility identifiers", "xcuitest", "ui test", "accessibilityidentifier", "accessibility identifier"],
    ["Previews with sample data for each visual state", "preview", "sample data"],
    ["Snapshot tests to catch visual changes", "snapshot"],
  ],
  "Most of the screen's behaviour lives in an @Observable model, which I unit-test directly: given these inputs, the state should be this. For the full flow I write a few XCUITests that find elements by accessibilityIdentifier and tap through key paths like sign-in. I keep Xcode previews for each state — loading, empty, error, long text — using sample data. Some teams add snapshot tests to catch unexpected visual changes.");

add("t-and-1", "testing", "junior", ["android"],
  "How do you test a ViewModel in Android?",
  [
    ["Plain JUnit test with a fake repository", "junit", "fake", "repository"],
    ["Use kotlinx-coroutines-test: runTest and a test Main dispatcher", "runtest", "test dispatcher", "setmain", "testdispatcher", "maindispatcherrule"],
    ["Assert StateFlow values (e.g. with Turbine)", "turbine", "stateflow", "value"],
    ["Runs on the JVM without an emulator, so it's fast", "fast", "jvm", "no emulator", "local test"],
  ],
  "ViewModel tests are local JUnit tests on the JVM — no emulator — so they're fast. I create the ViewModel with a fake repository returning fixed data. Because it uses viewModelScope, I replace the Main dispatcher with a test dispatcher (a MainDispatcherRule) and write the test inside runTest. Then I call an action and assert the StateFlow's value, or use Turbine to check the sequence of states, like Loading then Success.");

add("t-and-2", "testing", "mid", ["android"],
  "How do you write UI tests for Jetpack Compose?",
  [
    ["Use createComposeRule / ComposeTestRule", "createcomposerule", "composetestrule", "compose test", "createandroidcomposerule"],
    ["Find nodes by text, testTag or semantics", "testtag", "semantics", "onnodewithtext", "onnode"],
    ["Perform actions and assert results", "performclick", "assertisdisplayed", "assert"],
    ["Add screenshot tests (Roborazzi, Paparazzi)", "roborazzi", "paparazzi", "screenshot"],
  ],
  "I use createComposeRule and set the composable with fake state. Compose tests use the semantics tree: I find nodes with onNodeWithText or onNodeWithTag (testTag), perform actions like performClick or performTextInput, and assert with assertIsDisplayed or assertTextEquals. Because semantics also power accessibility, good labels make tests easier. For visual regressions I add screenshot tests with Roborazzi or Paparazzi, which run on the JVM.");

add("t-flu-1", "testing", "junior", ["flutter"],
  "What kinds of tests does Flutter support?",
  [
    ["Unit tests with package:test", "unit test", "package:test", "test("],
    ["Widget tests with testWidgets, WidgetTester, pumpWidget and finders", "testwidgets", "widgettester", "pumpwidget", "widget test", "find."],
    ["Integration tests with integration_test on a device", "integration_test", "integration test", "device"],
    ["Golden (screenshot) tests", "golden"],
  ],
  "Flutter has three kinds. Unit tests use package:test for plain Dart logic. Widget tests use testWidgets: the WidgetTester pumps a widget into a test environment without a device, finds widgets with find.text or find.byKey, taps them and checks the result — fast and very useful. Integration tests, with the integration_test package, run the whole app on a device or emulator. Golden tests compare a widget's rendering to a saved image.");

add("t-flu-2", "testing", "mid", ["flutter"],
  "How do you test a widget that depends on a network call?",
  [
    ["Inject a fake repository or client (constructor, provider overrides)", "fake", "mock", "mocktail", "mockito", "override", "inject"],
    ["Use pump / pumpAndSettle to move through async frames", "pump", "pumpandsettle"],
    ["Check loading, error and data states", "loading", "error", "data state"],
    ["Never hit the real network in tests", "no real network", "real network", "http client"],
  ],
  "The widget gets its data through a repository I can replace — via the constructor or, with Riverpod, ProviderScope overrides. In the test I pass a fake (or a mocktail mock) that returns data, throws, or never completes. After pumpWidget, I check the loading indicator, then call pump or pumpAndSettle to let the Future finish and check the data or error view. Tests never hit the real network; widget tests block real HTTP by default anyway.");

add("t-rn-1", "testing", "junior", ["rn"],
  "How do you test React Native components?",
  [
    ["Jest as the test runner", "jest"],
    ["React Native Testing Library: render, screen, fireEvent / userEvent", "testing library", "render", "fireevent", "userevent", "getbytext", "screen."],
    ["Test behaviour the user sees, not implementation details", "behavio", "implementation detail", "what the user sees"],
    ["Mock native modules and the network", "mock", "jest.mock", "msw"],
  ],
  "I use Jest with React Native Testing Library. A test renders the component, finds elements the way a user would — screen.getByText or getByRole — fires events like press or typing with userEvent, and asserts on what appears. I test behaviour, not implementation details like state variable names, so refactors don't break tests. Native modules and network calls are mocked with jest.mock or MSW.");

add("t-rn-2", "testing", "mid", ["rn"],
  "How do you run end-to-end tests for a React Native app?",
  [
    ["Use Detox or Maestro (or Appium)", "detox", "maestro", "appium"],
    ["Add testID props to find elements", "testid"],
    ["Run on simulators/emulators in CI", "ci", "simulator", "emulator"],
    ["Keep E2E tests few, focused on critical flows", "critical", "few", "login", "checkout", "happy path"],
  ],
  "I'd use Detox, which syncs with the app so it waits for animations and network, or Maestro, which uses simple YAML flows and is quick to start. Elements get testID props so tests don't depend on text that changes. The tests run in CI on simulators and emulators for each release branch. E2E tests are slow, so I keep them to the critical flows — sign-up, login, the main feature, payments — and leave details to unit tests.");

// ─── Behavioural ──────────────────────────────────────────────────────────────

add("b-1", "behavioural", "junior", null,
  "Tell me about a project you are proud of.",
  [
    ["What the app does, who it is for and what problem it solves", "problem", "users", "who it", "for people"],
    ["Your own role and decisions (say 'I')", "i built", "i decided", "my role", "i chose", "i designed", "i wrote", "i made"],
    ["A challenge and how you solved it", "challenge", "hard", "difficult", "solved", "fixed"],
    ["The result and what you learned", "result", "learned", "learnt", "impact", "shipped", "released"],
  ],
  "Pick one real project and tell it as a short story. Example shape: 'I built a recipe app that suggests meals from a photo of your fridge, for students who cook on a budget. I designed the screens and wrote the Flutter code, and I chose to run image labelling on-device so photos stay private. The hardest part was slow results on older phones; I fixed it by resizing images in an isolate first. I shipped it to a few friends, and I learned how much testing on real devices matters.'");

add("b-2", "behavioural", "junior", null,
  "Tell me about a time you got stuck on a bug. What did you do?",
  [
    ["The situation and why it mattered", "situation", "deadline", "users", "crash"],
    ["Your debugging steps: reproduce, read logs, isolate", "reproduce", "log", "debugger", "breakpoint", "isolate", "narrow"],
    ["How you used docs, AI or asked for help", "asked", "help", "documentation", "docs", "ai", "stack overflow"],
    ["The result and the lesson", "result", "fixed", "learned", "learnt", "now i"],
  ],
  "Use STAR: Situation, Task, Action, Result. For example: 'Before a demo, my app crashed only on some Android phones. First I reproduced it on an emulator with the same Android version, then read the stack trace and narrowed it down to a date-parsing function. I checked the docs and asked an AI assistant to explain the error, then verified its idea with a test. The fix was handling the device locale. Now I always test with a different language and region setting.'");

add("b-3", "behavioural", "junior", null,
  "How do you use AI tools in your daily coding, and how do you check their output?",
  [
    ["Concrete uses: boilerplate, explaining code, writing tests, refactoring", "boilerplate", "explain", "tests", "refactor", "docs"],
    ["Review and understand every line before using it", "review", "understand", "read", "check"],
    ["Run and test the code; verify APIs exist (AI can hallucinate)", "test", "run", "hallucinat", "verify", "docs"],
    ["Never paste secrets or private company code", "secret", "private", "api key", "company code", "confidential"],
  ],
  "I use AI for boilerplate, for explaining unfamiliar code or errors, for a first draft of tests, and for refactoring ideas. I treat its output like code from a new teammate: I read and understand every line before I keep it, and if I can't explain it, I don't merge it. I run it and write tests, and I check APIs against the official docs because AI sometimes invents functions or uses old versions. I never paste secrets, keys or private company code into tools the company hasn't approved.");

add("b-4", "behavioural", "mid", null,
  "Tell me about a time you disagreed with a teammate or designer. How did you handle it?",
  [
    ["You listened to understand their reasons", "listen", "understand", "their point", "asked why"],
    ["You used data or user needs, not just opinions", "data", "user", "test", "prototype", "evidence"],
    ["You reached a compromise or agreed to try something", "compromise", "agreed", "decided together", "trade-off", "tradeoff"],
    ["You stayed respectful and the relationship stayed good", "respect", "relationship", "calm", "thanked"],
  ],
  "Example: 'A designer wanted a custom animated tab bar that would take a week to build. I asked why it mattered to her, and it was about making the brand feel premium. I explained the cost and suggested we test a quick prototype with five users against the standard tab bar. Users preferred the standard one for clarity, so we kept it and added a smaller animation she liked. We stayed on good terms, and since then we prototype early before big UI decisions.'");

add("b-5", "behavioural", "mid", null,
  "Describe a time you had to deliver with a tight deadline. What did you cut and why?",
  [
    ["Prioritised must-haves (MVP) and cut scope", "priorit", "must-have", "must have", "mvp", "scope"],
    ["Communicated early with the team or stakeholders", "communicat", "told", "stakeholder", "manager", "early"],
    ["Kept quality on critical paths; noted tech debt", "quality", "test", "tech debt", "technical debt"],
    ["The outcome and follow-up", "result", "shipped", "delivered", "after", "follow"],
  ],
  "Example: 'We had two weeks to launch an AI chat feature for a conference. I listed everything and split it into must-haves — send, stream and show answers, handle errors — and nice-to-haves like chat history sync. On day two I told my manager which items would wait and why. I kept tests on the core chat flow and wrote down the shortcuts as tech-debt tickets. We shipped on time, and the following sprint we added history sync and paid back the debt.'");

add("b-6", "behavioural", "junior", null,
  "Why do you want to be a mobile developer, and why this company?",
  [
    ["Real motivation for mobile (apps people use every day)", "phone", "people use", "every day", "daily", "pocket"],
    ["Evidence: what you have built or learned", "built", "project", "learned", "course"],
    ["You researched the company's product", "your app", "your product", "company", "mission", "i used"],
    ["What you want to learn and contribute", "contribute", "learn", "grow", "help"],
  ],
  "Connect your reason to proof. For example: 'I like that mobile apps are in people's pockets all day — small details really change someone's day. That's why I built two apps this year, including one with on-device text recognition. I've used your app for a month and like how fast checkout is; I noticed you're adding AI features, which is what I've been studying. I want to learn from a strong mobile team and help ship features that feel that smooth.' Always use real details about the company.");

add("b-7", "behavioural", "mid", null,
  "Tell me about a mistake you made in production and what you changed afterwards.",
  [
    ["Honest ownership of the mistake", "my mistake", "i made", "i caused", "responsib", "i own"],
    ["Quick response: rollback, hotfix or feature flag, and telling people", "rollback", "roll back", "hotfix", "feature flag", "informed", "told"],
    ["Finding the root cause", "root cause", "why it happened", "because"],
    ["A process change (tests, review, monitoring, staged rollout)", "test", "review", "monitor", "staged rollout", "phased", "checklist", "alert"],
  ],
  "Example: 'I released an update where a database migration failed for users on an old app version, and the app crashed on launch for them. It was my change, so I said so right away, paused the phased rollout and shipped a hotfix the same day. The root cause was that I'd only tested migrating from the latest version. Afterwards I added migration tests from every older schema, and we now always use a staged rollout with crash-rate alerts.'");

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const INTERVIEW_BANK: readonly BankQuestion[] = BANK;

export function isTopic(v: unknown): v is Topic {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(TOPICS, v);
}

export function isLevel(v: unknown): v is Level {
  return v === "junior" || v === "mid";
}

function norm(s: string) {
  return s.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
}

/** Finds a bank question by its exact text (used to grade with the bank's key points). */
export function findBankQuestion(question: string): BankQuestion | undefined {
  const q = norm(question);
  return BANK.find((b) => norm(b.question) === q);
}

/**
 * Picks a question for this platform/topic/level, avoiding ones already asked.
 * Prefers the chosen level, then the other level. Returns `repeated: true` when every question was used.
 */
export function pickBankQuestion(
  platform: Platform,
  topic: Topic,
  level: Level,
  asked: string[],
  random: () => number = Math.random,
): { question: BankQuestion; repeated: boolean } {
  const askedSet = new Set(asked.map(norm));
  const pool = BANK.filter((b) => b.topic === topic && (!b.platforms || b.platforms.includes(platform)));
  const fresh = pool.filter((b) => !askedSet.has(norm(b.question)));
  const sameLevel = fresh.filter((b) => b.level === level);
  const choices = sameLevel.length ? sameLevel : fresh.length ? fresh : pool.filter((b) => b.level === level);
  const list = choices.length ? choices : pool;
  return { question: list[Math.floor(random() * list.length)], repeated: fresh.length === 0 };
}

// ─── Demo grading (no API key) ────────────────────────────────────────────────

const STOP = new Set(
  ("a an the and or but if of to in on at for with by from as is are be been it its this that these those you your " +
    "they them their we our i my me so than then when what which who how why use using used can will would should " +
    "not no do does did into out up about like e.g eg such also only just more most less very each every one two")
    .split(" "),
);

function stem(w: string) {
  return w.length > 5 ? w.replace(/(ing|ed|es|s)$/, "") : w.replace(/s$/, "");
}

function words(s: string) {
  return norm(s)
    .replace(/[^a-z0-9@#.+_\-'\s]/g, " ")
    .split(/[\s/]+/)
    .map((w) => w.replace(/^[.'-]+|[.'-]+$/g, ""))
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem);
}

/** A term must start at a word boundary; short terms (like "ai", "eas") must be whole words. */
function termHit(text: string, term: string) {
  const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const start = /^[a-z0-9]/.test(term) ? "(?:^|[^a-z0-9])" : "";
  const end = term.length <= 3 && /[a-z0-9]$/.test(term) ? "(?:e?s)?(?![a-z0-9])" : "";
  return new RegExp(start + esc + end).test(text);
}

/** True when the answer seems to cover a key point: a match term appears, or most of the point's words do. */
export function coversPoint(answer: string, point: string, terms: string[] = []): boolean {
  const a = norm(answer);
  if (terms.some((t) => t && termHit(a, t))) return true;
  const want = Array.from(new Set(words(point)));
  if (want.length === 0) return false;
  const have = new Set(words(answer));
  const hits = want.filter((w) => have.has(w)).length;
  return hits >= Math.max(2, Math.ceil(want.length * 0.5));
}

/** The four rubric dimensions shown as bars after each answer (0–100 each). */
export type Rubric = {
  problemSolving: number;
  technicalDepth: number;
  clearExplanation: number;
  measuringResults: number;
};
export type RubricKey = keyof Rubric;

export const RUBRIC: { id: RubricKey; name: string }[] = [
  { id: "problemSolving", name: "Problem solving" },
  { id: "technicalDepth", name: "Technical depth" },
  { id: "clearExplanation", name: "Clear explanation" },
  { id: "measuringResults", name: "Measuring results" },
];

export function isRubric(v: unknown): v is Rubric {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return RUBRIC.every((r) => typeof o[r.id] === "number" && Number.isFinite(o[r.id] as number));
}

export function clampScore(n: unknown): number {
  const x = typeof n === "number" ? n : Number(n);
  return Number.isFinite(x) ? Math.min(100, Math.max(0, Math.round(x))) : 0;
}

export type Feedback = {
  score: number;
  strengths: string[];
  improve: string[];
  modelAnswer: string;
  covered: string[];
  missing: string[];
  rubric: Rubric;
  /** One coaching sentence: what was strong, and the one thing that would raise the score. */
  tip: string;
};

const CONNECTORS = [
  "first", "then", "next", "after that", "finally", "because", "so that", "which means", "this way",
  "as a result", "for example", "for instance", "instead", "the reason", "that's why", "in the end", "if ", "when ",
];
const METRIC_WORDS = [
  "measure", "metric", "benchmark", "profile", "profiler", "before and after", "before vs", "compare", "track",
  "monitor", "crash rate", "crash-free", "latency", "frame", "fps", "jank", "analytics", "success rate", "p95",
  "p99", "logs", "dashboard", "test pass", "coverage", "rating", "conversion", "retention", "time to",
];
const RESULT_WORDS = ["result", "outcome", "improved", "reduced", "increased", "saved", "faster", "learned", "fixed", "shipped"];

function countHits(text: string, list: string[]) {
  return list.filter((w) => text.includes(w)).length;
}

/**
 * Rule-based rubric (no AI key). Each dimension comes from something we can actually see in the answer:
 * - Problem solving: share of the question's key points the answer covers.
 * - Technical depth: how many of the question's technical terms (tools, APIs, ideas) the answer uses.
 * - Clear explanation: length, sentence size and order words (first, then, because, for example…).
 * - Measuring results: numbers, units and measuring words (profile, before vs after, crash rate…).
 */
export function gradeRubric(
  answer: string,
  keyPoints: string[],
  match: string[][] | undefined,
  modelAnswer: string,
  covered: number,
  topic?: Topic,
): Rubric {
  const a = norm(answer);
  const wc = a.split(/\s+/).filter(Boolean).length;
  const lengthCap = wc < 15 ? 30 : wc < 35 ? 70 : 100;

  const problemSolving = Math.min(lengthCap, keyPoints.length ? Math.round((covered / keyPoints.length) * 100) : Math.min(60, wc));

  const terms = new Set<string>([...(match ?? []).flat().filter((t) => t.length > 2)]);
  for (const w of words(`${modelAnswer} ${keyPoints.join(" ")}`)) if (w.length >= 5) terms.add(w);
  const answerWords = new Set(words(answer));
  let techHits = 0;
  for (const t of terms) if (answerWords.has(t) || termHit(a, t)) techHits++;
  const target = Math.max(5, Math.min(10, Math.round(terms.size * 0.35)));
  const technicalDepth = Math.min(lengthCap, Math.round((Math.min(techHits, target) / target) * 100));

  const sentences = answer.split(/[.!?]+(?:\s|$)|\n+/).map((x) => x.trim()).filter((x) => x.split(/\s+/).length >= 3);
  const avg = sentences.length ? wc / sentences.length : wc;
  const lengthPts = wc < 40 ? Math.round((wc / 40) * 35) : wc > 300 ? 20 : 35;
  const orderPts = Math.round((Math.min(4, countHits(` ${a} `, CONNECTORS)) / 4) * 35);
  const sentencePts = sentences.length >= 3 ? 15 : sentences.length === 2 ? 8 : 0;
  const sizePts = avg >= 6 && avg <= 28 ? 15 : avg <= 40 ? 7 : 0;
  const clearExplanation = Math.min(100, lengthPts + orderPts + sentencePts + sizePts);

  const hasNumber = /\d/.test(a);
  const hasUnit = /\d\s*(%|ms|s\b|sec|seconds|fps|mb|kb|x\b|times|users|minutes|hours|days|stars?)/.test(a);
  const measureWords = countHits(a, METRIC_WORDS) + (topic === "behavioural" ? countHits(a, RESULT_WORDS) : 0);
  const measuringResults = Math.min(
    lengthCap,
    100,
    (hasUnit ? 40 : hasNumber ? 25 : 0) + Math.round((Math.min(3, measureWords) / 3) * 60),
  );

  return { problemSolving, technicalDepth, clearExplanation, measuringResults };
}

const TIP_FOR: Record<RubricKey, (missing: string[], topic?: Topic) => string> = {
  problemSolving: (missing) =>
    missing.length ? `also cover this point: ${missing[0].replace(/\.$/, "")}.` : "walk through your steps from finding the problem to fixing it.",
  technicalDepth: () => "name the exact tools, APIs or patterns you would use, and say why you'd pick them.",
  clearExplanation: () => "give it a clear order: the main idea in one sentence, then the steps (first…, then…), then a short example.",
  measuringResults: (_m, topic) =>
    topic === "behavioural"
      ? "end with the result: what changed, ideally with a number (time saved, bugs fixed, rating)."
      : "say how you'd measure it — a number before vs after the change (time in ms, jank frames, crash rate or tests passing).",
};

/** One coaching sentence from the rubric: praise the strongest part, then the single best fix. */
export function rubricTip(rubric: Rubric, missing: string[], topic?: Topic): string {
  const sorted = [...RUBRIC].sort((x, y) => rubric[y.id] - rubric[x.id]);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const praise = rubric[best.id] >= 60 ? `Strong ${best.name.toLowerCase()}. ` : "";
  if (rubric[worst.id] >= 85) return `${praise}This is interview-ready — practise saying it out loud in about a minute.`;
  return `${praise}To score higher, ${TIP_FOR[worst.id](missing, topic)}`;
}

/** Honest, rule-based feedback used when there is no AI key. */
export function gradeAnswer(
  answer: string,
  keyPoints: string[],
  match: string[][] | undefined,
  modelAnswer: string,
  topic?: Topic,
): Feedback {
  const covered: string[] = [];
  const missing: string[] = [];
  keyPoints.forEach((p, i) => (coversPoint(answer, p, match?.[i]) ? covered : missing).push(p));

  const wordCount = answer.trim().split(/\s+/).filter(Boolean).length;
  const ratio = keyPoints.length ? covered.length / keyPoints.length : 0;
  let score = ratio === 0 ? 1 : ratio < 0.34 ? 2 : ratio < 0.67 ? 3 : ratio < 1 ? 4 : 5;
  if (wordCount < 15) score = Math.min(score, 2);
  else if (wordCount < 35) score = Math.min(score, 4);

  const a = norm(answer);
  const hasExample = /for example|for instance|e\.g\.|such as|in my (app|project)|when i |i built|i used/.test(a);

  const strengths = covered.map((p) => `You covered: ${p}`);
  if (hasExample) strengths.push("You gave a concrete example — interviewers love that.");
  if (wordCount >= 60 && wordCount <= 250) strengths.push("Good length: detailed but still easy to follow.");

  const improve = missing.map((p) => `Add: ${p}`);
  if (wordCount < 35) improve.push("Say more. Aim for 4–6 sentences: the main idea, how it works, and an example.");
  if (wordCount > 300) improve.push("Try to be shorter. Lead with the main idea in one sentence, then add details.");
  if (!hasExample) {
    improve.push(
      topic === "behavioural"
        ? "Tell a real story with STAR: Situation, Task, Action (what YOU did), Result."
        : "Add a short real example from an app you built or would build.",
    );
  }
  if (strengths.length === 0) strengths.push("You made an attempt — that's how you improve. Compare with the model answer below.");

  const rubric = gradeRubric(answer, keyPoints, match, modelAnswer, covered.length, topic);
  return { score, strengths, improve, modelAnswer, covered, missing, rubric, tip: rubricTip(rubric, missing, topic) };
}
