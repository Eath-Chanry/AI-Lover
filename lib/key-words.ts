// The four words to know in each lesson, in plain English and Khmer.
// Terms stay in English (code and documentation use them); only the meaning is translated.
// The Khmer text was drafted with AI. Corrections from Khmer speakers are welcome.

export type KeyWord = { term: string; en: string; km: string };

export const KEY_WORDS: Record<string, KeyWord[]> = {
  "1-1": [
    { term: "Declarative UI", en: "You say what the screen looks like; the framework draws it.", km: "អ្នកប្រាប់ថាអេក្រង់មើលទៅដូចម្ដេច ហើយ framework គូរវាឲ្យអ្នក។" },
    { term: "Widget / View / Component", en: "One small piece of the screen, like a text or a button.", km: "បំណែកតូចមួយនៃអេក្រង់ ដូចជាអក្សរ ឬប៊ូតុង។" },
    { term: "Padding", en: "Empty space inside a piece, around its content.", km: "ចន្លោះទំនេរខាងក្នុងបំណែកមួយ នៅជុំវិញខ្លឹមសាររបស់វា។" },
    { term: "Accessibility", en: "Making the app usable for everyone, including people who use a screen reader.", km: "ធ្វើឲ្យមនុស្សគ្រប់គ្នាអាចប្រើកម្មវិធីបាន រួមទាំងអ្នកប្រើកម្មវិធីអានអេក្រង់។" },
  ],
  "1-2": [
    { term: "State", en: "A value that can change while the screen is open.", km: "តម្លៃដែលអាចផ្លាស់ប្ដូរ ពេលអេក្រង់កំពុងបើក។" },
    { term: "Derived value", en: "A value you work out from state each time, instead of saving it.", km: "តម្លៃដែលគណនាចេញពី state រាល់ពេល ដោយមិនរក្សាទុកដាច់ដោយឡែក។" },
    { term: "Event", en: "Something the user does, like a tap or typing a letter.", km: "សកម្មភាពរបស់អ្នកប្រើ ដូចជាការចុច ឬការវាយអក្សរ។" },
    { term: "Trim", en: "Remove the spaces at the start and end of a text.", km: "លុបដកឃ្លានៅដើម និងនៅចុងអត្ថបទ។" },
  ],
  "1-3": [
    { term: "Lazy list", en: "A list that only builds the rows you can see, so it stays fast.", km: "បញ្ជីដែលបង្កើតតែជួរដែលមើលឃើញ ដូច្នេះវាដំណើរការលឿន។" },
    { term: "Stable id", en: "A name for one item that never changes, so the app can tell items apart.", km: "លេខសម្គាល់របស់ធាតុមួយដែលមិនផ្លាស់ប្ដូរ ដើម្បីឲ្យកម្មវិធីសម្គាល់ធាតុនីមួយៗបាន។" },
    { term: "Navigation", en: "Moving from one screen to another and back.", km: "ការផ្លាស់ទីពីអេក្រង់មួយទៅអេក្រង់មួយទៀត ហើយត្រឡប់មកវិញ។" },
    { term: "Empty state", en: "What the screen shows when there is nothing in the list yet.", km: "អ្វីដែលអេក្រង់បង្ហាញ ពេលបញ្ជីមិនទាន់មានអ្វីសោះ។" },
  ],
  "2-1": [
    { term: "API", en: "A way for one program to ask another program for something.", km: "មធ្យោបាយឲ្យកម្មវិធីមួយស្នើសុំអ្វីមួយពីកម្មវិធីមួយទៀត។" },
    { term: "API key", en: "A secret password for an API. Anyone who has it can spend your money.", km: "លេខសម្ងាត់សម្រាប់ប្រើ API។ អ្នកណាមានវា អាចចំណាយលុយរបស់អ្នកបាន។" },
    { term: "Backend server", en: "Your own computer on the internet that keeps the key and calls the AI.", km: "កុំព្យូទ័ររបស់អ្នកនៅលើអ៊ីនធឺណិត ដែលរក្សា key និងហៅ AI។" },
    { term: "Async", en: "Work that takes time and runs without freezing the screen.", km: "ការងារដែលត្រូវការពេល ហើយដំណើរការដោយមិនធ្វើឲ្យអេក្រង់គាំង។" },
  ],
  "2-2": [
    { term: "Stream", en: "Data that arrives piece by piece instead of all at once.", km: "ទិន្នន័យដែលមកដល់ម្ដងបន្តិចៗ មិនមែនមកតែម្ដងទាំងអស់ទេ។" },
    { term: "Token", en: "A small piece of text, often part of a word, that the AI writes one at a time.", km: "បំណែកអត្ថបទតូចមួយ ជាញឹកញាប់ជាផ្នែកនៃពាក្យ ដែល AI សរសេរម្ដងមួយៗ។" },
    { term: "Cancel", en: "Stop work that is still running, for example when the user taps Stop.", km: "បញ្ឈប់ការងារដែលកំពុងដំណើរការ ឧទាហរណ៍ពេលអ្នកប្រើចុច Stop។" },
    { term: "Main thread", en: "The part of the app that draws the screen. Keep slow work away from it.", km: "ផ្នែកនៃកម្មវិធីដែលគូរអេក្រង់។ កុំដាក់ការងារយឺតនៅលើវា។" },
  ],
  "2-3": [
    { term: "Prompt", en: "The instructions you give the AI.", km: "សេចក្ដីណែនាំដែលអ្នកផ្ដល់ឲ្យ AI។" },
    { term: "JSON", en: "A simple text format for data that programs can read.", km: "ទម្រង់អត្ថបទសាមញ្ញសម្រាប់ទិន្នន័យ ដែលកម្មវិធីអាចអានបាន។" },
    { term: "Rate limit (429)", en: "The server says: too many requests, wait and try again.", km: "server ប្រាប់ថា៖ សំណើច្រើនពេក សូមរង់ចាំ រួចសាកម្ដងទៀត។" },
    { term: "Retry with backoff", en: "Try again, waiting a little longer each time.", km: "សាកម្ដងទៀត ដោយរង់ចាំយូរជាងមុនបន្តិចរាល់ពេល។" },
  ],
  "3-1": [
    { term: "On-device AI", en: "The AI model runs on the phone itself, even without internet.", km: "ម៉ូដែល AI ដំណើរការនៅលើទូរសព្ទផ្ទាល់ ទោះគ្មានអ៊ីនធឺណិតក៏ដោយ។" },
    { term: "Cloud AI", en: "The AI model runs on a big computer far away, over the internet.", km: "ម៉ូដែល AI ដំណើរការនៅលើកុំព្យូទ័រធំមួយនៅឆ្ងាយ តាមអ៊ីនធឺណិត។" },
    { term: "Latency", en: "How long you wait before the answer starts.", km: "រយៈពេលរង់ចាំ មុនពេលចម្លើយចាប់ផ្ដើម។" },
    { term: "Fallback", en: "The backup plan when the first choice doesn't work.", km: "ផែនការបម្រុង ពេលជម្រើសទីមួយមិនដំណើរការ។" },
  ],
  "3-2": [
    { term: "Personal data", en: "Information about a person, like a name, phone number or photo.", km: "ព័ត៌មានអំពីមនុស្សម្នាក់ ដូចជាឈ្មោះ លេខទូរសព្ទ ឬរូបថត។" },
    { term: "Consent", en: "The user clearly says yes before you use their data.", km: "អ្នកប្រើយល់ព្រមយ៉ាងច្បាស់ មុនពេលអ្នកប្រើទិន្នន័យរបស់គេ។" },
    { term: "Redact", en: "Remove or hide private details before sending text.", km: "លុប ឬលាក់ព័ត៌មានឯកជន មុនពេលផ្ញើអត្ថបទ។" },
    { term: "Guardrail", en: "A rule that stops the AI from doing something unsafe.", km: "ច្បាប់ដែលរារាំង AI មិនឲ្យធ្វើអ្វីដែលគ្មានសុវត្ថិភាព។" },
  ],
  "3-3": [
    { term: "Unit test", en: "A small program that checks one small part of your code.", km: "កម្មវិធីតូចមួយដែលពិនិត្យផ្នែកតូចមួយនៃកូដរបស់អ្នក។" },
    { term: "Eval", en: "A set of example questions used to measure how good the AI is.", km: "សំណុំសំណួរគំរូ សម្រាប់វាស់ថា AI ល្អកម្រិតណា។" },
    { term: "Edge case", en: "An unusual input that often breaks code, like an empty text.", km: "ករណីពិសេសដែលច្រើនធ្វើឲ្យកូដខូច ដូចជាអត្ថបទទទេ។" },
    { term: "Pass rate", en: "How many tests passed out of all the tests.", km: "ចំនួនតេស្តដែលជាប់ ធៀបនឹងតេស្តទាំងអស់។" },
  ],
  "4-1": [
    { term: "AI coding agent", en: "An AI that writes and changes code for you, step by step.", km: "AI ដែលសរសេរ និងកែកូដឲ្យអ្នក មួយជំហានម្ដងៗ។" },
    { term: "Spec", en: "A short text that says what to build and when it is done.", km: "អត្ថបទខ្លីដែលប្រាប់ថាត្រូវបង្កើតអ្វី ហើយពេលណាទើបចប់។" },
    { term: "Diff", en: "A view that shows which lines were added or removed.", km: "ការបង្ហាញថាបន្ទាត់ណាត្រូវបានបន្ថែម ឬលុប។" },
    { term: "Code review", en: "Reading a change carefully before you accept it.", km: "ការអានការផ្លាស់ប្ដូរកូដដោយប្រុងប្រយ័ត្ន មុនពេលទទួលយក។" },
  ],
  "4-2": [
    { term: "Version name", en: "The number people see, like 1.2.0.", km: "លេខជំនាន់ដែលមនុស្សមើលឃើញ ដូចជា 1.2.0។" },
    { term: "Build number", en: "The number the store uses. It must go up every time.", km: "លេខដែល store ប្រើ។ វាត្រូវតែកើនឡើងរាល់ពេល។" },
    { term: "Permission", en: "Asking the user before you use the camera, microphone or location.", km: "ការសុំការអនុញ្ញាតពីអ្នកប្រើ មុនប្រើកាមេរ៉ា មីក្រូហ្វូន ឬទីតាំង។" },
    { term: "Beta tester", en: "A person who tries your app before everyone else.", km: "អ្នកដែលសាកល្បងកម្មវិធីរបស់អ្នក មុនអ្នកដទៃ។" },
  ],
  "4-3": [
    { term: "Capstone", en: "The final project that shows everything you learned.", km: "គម្រោងចុងក្រោយ ដែលបង្ហាញអ្វីៗទាំងអស់ដែលអ្នកបានរៀន។" },
    { term: "MVP", en: "The smallest version of your app that is already useful.", km: "ជំនាន់តូចបំផុតនៃកម្មវិធី ដែលមានប្រយោជន៍រួចហើយ។" },
    { term: "README", en: "The first page of a project: what it does and how to run it.", km: "ទំព័រដំបូងនៃគម្រោង៖ វាធ្វើអ្វី និងរបៀបដំណើរការវា។" },
    { term: "Portfolio", en: "A collection of your work to show employers or schools.", km: "បណ្ដុំស្នាដៃរបស់អ្នក សម្រាប់បង្ហាញនិយោជក ឬសាលា។" },
  ],
};
