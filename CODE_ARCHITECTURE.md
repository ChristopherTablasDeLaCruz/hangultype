# HangulType Code Architecture

A guide to the main application routes, typing engine and API.

---

## 📁 Project Structure Overview

```
hangultype/
├── client/          # Next.js frontend
└── server/          # FastAPI backend
```

---

# 🎨 Frontend (client/)

## 📄 App Pages (`client/src/app/`)

### `layout.tsx`
**Purpose:** Root layout wrapper for the entire Next.js application

**Key Elements:**
- `RootLayout` - Wraps all pages with fonts and AuthProvider
- Applies Geist Sans
- Wraps children in `<AuthProvider>` for global auth state

**Why Needed:** Provides consistent layout, fonts, and authentication context across all pages

---

### `page.tsx`

The home page links to the default lesson and three local warm-ups. `Garden.tsx` layers original SVGs from `public/garden/`. Only the result scene enables the one-shot swing, and only when motion is allowed. `KeyboardHelp.tsx` uses a native modal dialog with a separate input for a single-vowel check.

### `login/page.tsx`
**Purpose:** Authentication page with sign in, sign up, and guest mode

**Key Functions:**
- `handleSignIn()` - Authenticates user with email/password
- `handleSignUp()` - Creates new user account
- `handleSubmit()` - Routes to sign in or sign up based on mode
- `handleGuestMode()` - Bypasses auth, goes to lessons

**State:**
- `mode` - Toggles between "signin" and "signup"
- `email`, `password` - Form inputs
- `loading` - Shows processing state
- `message` - Displays errors/success inline

**Why Needed:** Single entry point for authentication with clear UX, supports both authenticated and guest users

---

### `lessons/page.tsx`

Loads the catalog independently of progress. Completed IDs are scoped to the current user and intersected with the available lessons. The page shows a warning if account progress is unavailable. Lessons remain usable.

### `practice/page.tsx`

The `warmup` query selects an exact local ID from `utils/typing/warmups.ts` and bypasses the curriculum loader. An invalid warm-up never falls through to a saved lesson. Warm-ups and their reviews use the same engine as lessons.

`LessonSession` is keyed by lesson and account for curriculum practice. `PracticeRun` remounts on retry or review. Only the active line renders character feedback. The preceding and following lines give context. A labeled input receives native IME text without moving the selection each render.

### `profile/page.tsx`

Guests return to login. The profile fetches lessons and verified progress concurrently. A failed request shows a retry option. Old responses are ignored when the account changes.

### `auth/callback/route.ts`

Exchanges the email confirmation code for a session. `lib/redirect.ts` restricts the destination to a local path and falls back to `/lessons`.

---

## 🧩 Components (`client/src/components/`)

### `ErrorBoundary.tsx`
**Purpose:** Catches JavaScript errors in component tree

**Key Methods:**
- `getDerivedStateFromError()` - Updates state when error caught
- `componentDidCatch()` - Logs error details
- `handleReset()` - Returns user to lessons page

**Why Needed:** Prevents entire app crash, shows friendly error screen

---

### `KoreanKeyboard.tsx`
**Purpose:** Visual representation of Korean keyboard layout

**Props:**
- `activeKeys` - Keys currently being pressed (flashed)
- `guideKeys` - Keys to press next (highlighted)
- `focusKeys` - Keys featured in current lesson
- `shiftActive` - Whether Shift is held

**Why Needed:** Visual guidance showing which keys to press, helps beginners learn keyboard layout

---

### Practice Components (`client/src/components/practice/`)

#### `CharacterDisplay.tsx`

Uses the same analysis as the hints. It renders the matched characters, current position, partial or incorrect input and the expected character. A wavy underline distinguishes errors, and the input description provides the target to assistive technology.

---

#### `LessonIntro.tsx`
**Purpose:** Shows lesson details before practice begins

**Content:**
- Lesson title and description
- First key and total lines
- Start button

**Why Needed:** Gives users context about what they'll practice

---

#### `CompletionModal.tsx`

Replaces the typing area with a result section. Focus moves to its heading so the Enter key that commits the last character cannot activate Retry. Tab reaches the available actions in order. The section shows save status and offers review, next lesson and return navigation. A review repeats up to six missed Hangul characters twice, with ties in first-seen order.

---

#### `GuidanceMessage.tsx`
**Purpose:** Shows hint messages for complex characters

**Examples:**
- "Type ㅗ then ㅏ to make ㅘ"
- "Backspace and try again"

**Why Needed:** Helps users understand multi-stroke input requirements

---

#### `PerformanceStats.tsx`
**Purpose:** Live progress and accuracy with an expandable speed reading

**Why Needed:** Live feedback during practice session

---

#### `KeyboardWarning.tsx`

An inline alert for unexpected Latin input. Deleting the typo or typing Korean clears it. Physical key codes drive the keyboard animation only.

---

## 🎣 Hooks (`client/src/hooks/`)

### `useAuth()` (from context)
**Purpose:** Accesses global authentication state

**Returns:**
- `user` - Current user object or null
- `loading` - Whether auth is initializing

**Why Needed:** Centralized auth state prevents multiple getUser() calls

---

### `useKoreanTyping.ts`

Routes input and composition events to `updateRun`. It preserves the raw input value for the IME, manages key highlights and advances after a committed matching line. A fresh line retains the session clock, attempted strokes, errors, missed characters and paste flag.

### `useLessonProgress.ts`

Resolves the URL against the ordered lesson catalog. A missing parameter selects `1.1.1` when available and otherwise the first lesson. Unknown IDs and empty catalogs produce recoverable errors. Practice does not need the user’s prior attempt history.

### `usePerformanceTracking.ts`

Displays live WPM and accuracy. The final clock and counters are shared with the single submission for a signed-in lesson. Review and warm-ups pass no user ID. Responses distinguish saved, unverified and unconfirmed results. The client does not automatically retry POST requests.

---

## 🛠️ Utilities (`client/src/utils/`)

### Korean Utils (`client/src/utils/korean/`)

#### `mappings.ts`
**Purpose:** Defines all Korean character mappings and sequences

**Exports:**
- `qwertyToKorean` - Maps physical keys to Korean characters
- `complexVowelSequences` - Multi-keystroke vowels (ㅘ, ㅝ, etc.)
- `compoundFinalSequences` - Multi-keystroke finals (ㄺ, ㄻ, etc.)
- `doubleConsonantMappings` - Double consonants (ㄲ, ㅆ with Shift)
- `shiftVowelMappings` - Shift vowels (ㅒ, ㅖ)
- `CONSONANTS`, `VOWELS`, `FINALS` - Character sets for decomposition
- `KEY_FLASH_MS` - Duration of key flash animation

**Why Needed:** Central source of truth for Korean keyboard layout and character composition rules

---

#### `decomposition.ts`
**Purpose:** Breaks Korean syllables into component jamo

**Key Functions:**
- `breakDownSyllable(char)` - Splits syllable into [initial, vowel, final]
  - Example: "한" → ["ㅎ", "ㅏ", "ㄴ"]
- `textToJamoSequence(text)` - Converts full text to jamo array
  - Example: "안녕" → ["ㅇ", "ㅏ", "ㄴ", "ㄴ", "ㅕ", "ㅇ"]

**How It Works:**
- Uses Unicode math (Korean syllables are 0xAC00 - 0xD7A3)
- Formula: syllableIndex = code - 0xAC00
- Extracts: initial (÷588), vowel (÷28), final (mod 28)

**Why Needed:** Korean IME composes characters, but we need to track individual keystrokes. This decomposes them for comparison.

---

#### `guidance.ts`

`getSmartGuidance` maps the expected jamo to two-set keys, including Shift for doubled consonants and shifted vowels. `getSequenceGuidance` prompts for each component of a compound and can ask for a restart if the slot was corrupted.

### Typing Utils (`client/src/utils/typing/`)

#### `practice.ts`

`describeLine` expands normalized Hangul into strokes with indices back to each character and jamo. `analyzeLine` compares character and stroke prefixes independently. A valid stroke prefix can span syllable boundaries during composition, as in `읽` while typing `일기`. Completion requires exact normalized characters and a commit.

`measureEdit` removes the shared prefix and suffix of successive stroke sequences, counting newly inserted strokes and their mismatches. `updateRun` also tracks the active compound lock, timing and review targets. See [scoring details](README.md#how-practice-is-scored).

---

#### `textSplitting.ts`
**Purpose:** Breaks long text into manageable lines

**Key Function:**
- `splitTextIntoLines(text, maxLength = 40)` - Splits text intelligently

**Logic:**
1. Short token drills (e.g., "ㄱ ㄴ ㄷ") - splits by spaces
2. No spaces - returns as single line
3. Sentences - splits at sentence boundaries (. ! ?)
4. Long sentences - breaks at word boundaries

**Why Needed:** Prevents lines from being too long, improves readability, maintains context (doesn't break mid-sentence)

---

#### `accuracy.ts`
**Purpose:** Calculates WPM and accuracy metrics

**Key Functions:**
- `calculateWPM(keystrokes, minutes)` - Standard WPM formula
  - Formula: (keystrokes ÷ 5) ÷ minutes
  - Why divide by 5: Standard "word" = 5 characters

- `calculateKeystrokeAccuracy(total, errors)` - Accuracy percentage
  - Formula: ((total - errors) ÷ total) × 100

**Why Needed:** Standardized performance metrics

---

### Supabase Utils (`client/src/utils/supabase/`)

#### `client.ts`
**Purpose:** Creates Supabase browser client

**Why Needed:** Singleton pattern for Supabase client, uses environment variables

---

## 🌐 Context (`client/src/context/`)

### `AuthContext.tsx`
**Purpose:** Global authentication state provider

**Key Elements:**
- `AuthProvider` - Component that wraps app
- `useAuth()` - Hook to access auth state

**How It Works:**
1. Subscribes to `onAuthStateChange` on mount
2. Receives the initial session and subsequent updates through this subscription
3. Provides `{user, loading}` to entire app
4. Cleans up subscription on unmount

**Why Needed:**
- Single source of truth for auth state
- Prevents multiple redundant `getUser()` calls
- Provides real-time auth updates across all pages

---

## 📦 Types (`client/src/types/`)

### `lesson.ts`
**Purpose:** TypeScript interfaces for lesson data

**Key Interfaces:**
- `DBLesson` - Raw database response shape
  - Has `lesson_number`, `content_json`, `order_index`

- `Lesson` - Formatted lesson object used in app
  - Has `lessonNumber`, `targetText`, `instructions`, `focusKeys`
  - Flattens `content_json` into top level

**Why Needed:** Type safety, clear data contracts between API and frontend

---

## 🔌 API Client (`client/src/lib/`)

### `api.ts`
**Purpose:** Centralized API client with typed methods

**Key Functions:**
- `fetchJSON<T>(path, options)` - Generic fetch wrapper with error handling
- `authHeaders(userId)` - Builds `Authorization: Bearer <token>` header from the
  current Supabase session after checking the expected account
- `mapLesson(row)` - Converts a `DBLesson` row into the app's `Lesson` shape
- `api.getLessons()` - Fetches all lessons (public, returns mapped `Lesson[]`)
- `api.getProgress(userId)` - Fetches user progress (authenticated)
- `api.submitAttempt(userId, data)` - Submits typing performance (authenticated;
  the server derives `user_id` from the JWT)

**Why Needed:**
- Single source of truth for API calls — all pages and hooks go through it
- Consistent error handling and auth headers
- Type safety
- Easy to mock for testing

---

# 🖥️ Backend (server/)

## 📄 Main Files (`server/app/`)

### `main.py`
**Purpose:** FastAPI application with all API routes

**Configuration:**
- CORS middleware (origins from env variable)
- Title: "HangulType API"

**Auth:**
- `get_current_user_id()` dependency validates the Supabase JWT from the
  `Authorization: Bearer` header (via `db.auth.get_user`) and returns the
  authenticated user's id. Progress and attempt endpoints require it.

**Endpoints:**

#### `GET /`
- Health check endpoint
- Returns: `{"status": "ok", "message": "HangulType API is running"}`

#### `GET /lessons`
- Returns all lessons sorted by order_index
- Response Model: `list[LessonResponse]`
- Public access (no auth required)

#### `GET /user/progress/{user_id}`
- Returns user's completed lessons and averages
- Response Model: `ProgressResponse`
- Requires auth; returns 403 unless `user_id` matches the token's user
- Aggregates verified attempts across pages ordered by creation time and ID
- Calculates:
  - `completed_lessons` - Unique lesson IDs
  - `average_wpm` - Mean WPM across verified attempts
  - `average_accuracy` - Mean accuracy across verified attempts

#### `POST /attempts`
- Saves typing attempt to database
- Requires auth; `user_id` is derived from the JWT, not the request body
- Request Model: `AttemptCreate`
- Response Model: `AttemptResponse`
- Uses model properties for calculations:
  - `attempt.wpm` - Calculated by model
  - `attempt.accuracy` - Calculated by model
  - `attempt.verified` - Speed filter (WPM < 250)

**Why Needed:** Provides API for lesson data and progress tracking, validates and stores performance data

---

### `models.py`
**Purpose:** Pydantic models for request/response validation

**Models:**

#### `AttemptCreate`
- Request body for creating attempt
- Fields: `lesson_id`, `start_time`, `end_time`, `total_keystrokes`, `error_count`
  (`user_id` comes from the authenticated JWT, not the body)
- Validators:
  - Duration must fit 0.01 to 999,999.99 seconds
  - Attempted strokes must be 1 to 1,000,000 and errors must be between zero and the attempted count
- Properties (business logic):
  - `duration_seconds` - Calculated from timestamps
  - `wpm` - Words per minute calculation
  - `accuracy` - Percentage calculation
  - `verified` - Boolean speed filter

#### `ProgressResponse`
- Fields: `completed_lessons: list[str]`, `average_wpm: float`, `average_accuracy: float`

#### `LessonResponse`
- Fields: `id`, `title`, `description`, `phase`, `unit`, `lesson_number`, `difficulty`, `order_index`, `content_json`

#### `AttemptResponse`
- Fields: `status: str`, `data: dict`

**Why Needed:**
- Type safety at API boundaries
- Automatic validation
- Business logic encapsulated in models
- Clear API contracts

---

### `dependencies.py`
**Purpose:** Dependency injection for Supabase client

**Key Function:**
- `get_supabase()` - Lazily creates the Supabase client from env variables
  (`@lru_cache` singleton); raises a clear error if config is missing

**Why Needed:**
- Singleton pattern for database connections
- Importing the app never crashes on missing env vars (fails at first use
  with a clear message instead)
- Easy to mock for testing
- Centralized configuration

---

# 🔄 Data Flow

## Typing Flow
```
User Types
    ↓
practice/page.tsx (input and composition events)
    ↓
useKoreanTyping.ts (processes input)
    ↓
decomposition.ts (converts to jamo)
    ↓
guidance.ts (calculates next keys)
    ↓
CharacterDisplay.tsx (shows visual feedback)
    ↓
KoreanKeyboard.tsx (highlights keys)
```

## Progress Flow
```
Lesson Complete
    ↓
usePerformanceTracking.ts (submitAttempt)
    ↓
api.ts (API call)
    ↓
server/app/main.py POST /attempts
    ↓
models.py (validates & calculates)
    ↓
Supabase Database
```

## Auth Flow
```
User Logs In
    ↓
login/page.tsx (handleSignIn)
    ↓
Supabase Auth
    ↓
auth/callback/route.ts (if email signup)
    ↓
AuthContext.tsx (global state)
    ↓
All pages access via useAuth()
```

---

# 🎯 Key Architectural Decisions

## Why Jamo Decomposition?
Korean IME composes characters as you type (ㅎ + ㅏ → 하). We decompose them back to track individual keystrokes and provide accurate guidance.

## Why Compound Finals?
Characters like ㄺ require two keystrokes (ㄹ + ㄱ), but appear as single jamo. The guidance system must track partial progress.

## Why Locking Mechanism?
Sometimes IME gets into inconsistent states (e.g., user typed wrong follow-up). Locking prevents corrupted state and guides user to backspace.

## Why Multi-Line Display?
Showing completed and upcoming lines gives context, reduces surprises, and makes progress feel more natural.

## Why Guest Mode?
Reduces friction for new users, allows trial without commitment, increases conversion.

## Why Centralized Auth Context?
Prevents redundant API calls, provides single source of truth, enables real-time updates across app.

## Why Pydantic Properties for Business Logic?
Keeps models self-contained, makes testing easier, follows single responsibility principle.

---

# 📊 File Importance Matrix

| File | Importance | Complexity | Change Frequency |
|------|-----------|------------|------------------|
| useKoreanTyping.ts | Critical | High | Low |
| guidance.ts | Critical | High | Medium |
| decomposition.ts | Critical | Medium | Low |
| practice/page.tsx | Critical | High | Medium |
| CharacterDisplay.tsx | Critical | High | Medium |
| mappings.ts | Critical | Low | Low |
| main.py | Critical | Medium | Medium |
| AuthContext.tsx | High | Low | Low |
| useLessonProgress.ts | High | Medium | Medium |
| api.ts | High | Low | Medium |
| models.py | High | Medium | Medium |
