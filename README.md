# HangulType

A garden-themed Korean typing tutor with short practice activities, two-set keyboard hints and guided lessons.

See [delivery progress](PROGRESS.md) for implemented features, verification and remaining release checks.

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![FastAPI](https://img.shields.io/badge/FastAPI-0.128+-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

## First try

1. Open **Keyboard help**. Switch to Korean 2-Set on your device, then try the H key. The check looks for `ㅗ` in the box. It cannot change your device settings.
2. Choose **Start typing** for the first curriculum lesson or pick a two-character warm-up. Vowels (`ㅗ ㅓ`), consonants (`ㄱ ㄴ`) and syllables (`가 나`) work without the lesson API once the app is loaded. These warm-ups and their reviews never save scores.
3. Follow the highlighted key. A gap means Space. Use Backspace to try again. After a lesson you can review missed characters, retry or choose the next lesson.

Only the result screen animates the monkeys. Finishing a full lesson also triggers a short burst of confetti behind the results. Both effects run once and respect the device’s reduced-motion preference. Keyboard users can close help with Escape, then Tab through the available actions on the results screen.

## Features

### Core Typing Engine

- **Intelligent Korean Input Detection** - Automatically detects and guides correct IME usage
- **Multi-Stroke Character Support** - Full support for complex vowels (ㅘ, ㅝ, etc.) and compound final consonants (ㄺ, ㄻ, etc.)
- **Real-Time Visual Feedback**
  - ✅ Green: Correct characters
  - 🟡 Yellow: Partial progress on multi-stroke characters
  - 🔴 Red: Errors with visual indication of what you typed vs. what's expected
- **Two-set guidance** - Shift hints for ㄲ, ㄸ, ㅃ, ㅆ, ㅉ, ㅒ and ㅖ, including final ㄲ and ㅆ
- **Live Progress Display** - Shows partial character completion during multi-stroke typing

### Progressive Curriculum

- **Phase 1: Foundation** - Master basic jamo (consonants and vowels)
- **Phase 2: Syllables** - Combine jamo into syllable blocks
- **Phase 3: Words** - Practice real Korean vocabulary
- **Phase 4: Sentences** - Build fluency with full sentences
- **Phase 5: Advanced** - Complex paragraphs and real-world text

### Performance Tracking

- **Progress** - The practice screen shows the current line, matching progress and accuracy. Expand accuracy for words per minute.
- **Cloud Sync** - Progress saved to Supabase
- **Learning path** - Browse lessons by unit, resume the first unfinished activity and adjust key and finger hints during practice. See the [v2 preview and migration guide](curriculum/README.md).
- **User Profiles** - Track completed lessons and view aggregated stats
- **Timed assessments** use four fixed passages at `/assessments`. The clock starts with input. Each five required strokes count as one word. Corrections cost time. Eligible records are tracked separately for each passage. With enough independent keystrokes the result also suggests an optional starting lesson.
- **Daily review** in My Stats recommends up to three exercises using previously observed keys. Independent, accurate reviews extend the interval. Try the guest example at `/profile/demo` in the local preview. See the [migration order and save flag](curriculum/README.md).
- **Daily goals** are optional for guests with browser saving enabled and signed-in v2 learners. Each distinct saved lesson counts once per UTC day. Choose a target in Guest progress or My stats. The preference stays in that browser.
- **My garden** shows plants earned from saved lessons and best key levels in My stats. The guest preview shows sample plants under Guest progress → Explore sample stats.
- **Writing practice** at `/write` includes three Korean stories and a free typing pad. Switch between English and 한국어 in the picker. Story scores and drafts stay out of saved progress. Leaving the page can clear your draft.
- **Personal review** - After a lesson, practice up to six of your most missed Hangul characters twice. Review runs stay in memory and do not change cloud stats.

### How practice is scored

Select Korean 2-Set in your operating system. Type the highlighted line, including spaces. If the last character is still composing, press Enter or tap **Finish line** to commit it. A line must match exactly after Hangul normalization. The next line starts automatically.

- **Accuracy** starts at 100%. Each new two-set stroke counts as an attempt. Incorrect strokes count immediately. Backspace and navigation keys add no attempts. For a target of `ㅗ`, typing `h`, deleting it and typing `ㅗ` yields 50% accuracy. A shifted letter counts once. A compound such as `ㅘ` counts as two strokes.
- **Done** tracks matching strokes from the start of each line. The last percent requires a committed match. A temporary `한` while composing `하나` is valid progress.
- **WPM** uses five attempted strokes per word, timed from first input through completion. These are estimates from input changes, including on mobile. IMEs can group or replace strokes. Historical attempts retain their original backspace-based scores.
- **Guest progress** is off by default. Choose **Save on this browser** in Lessons to keep the latest lesson summaries on the device. Anyone using the browser as a guest can see or clear them at `/guest`. Signing in keeps these separate.
- **Cloud saving** requires sign-in. Assessments and daily reviews also require the v2 flag. Guest practice, warm-ups, immediate missed-character reviews, detected pastes and drops, and runs shorter than 10 ms do not submit scores. Wait for confirmation before leaving. If confirmation fails, check My Stats before retrying. The default legacy endpoint has no offline queue. The optional [v2 save flow](curriculum/README.md) retries signed-in summaries with a stable submission ID. The API excludes attempts at or above 250 rounded WPM from progress. This is a plausibility check on client-supplied numbers and cannot prove that a lesson was typed.

## Tech Stack

### Frontend

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first styling
- **Supabase Client** - Authentication and real-time data

### Backend

- **FastAPI** - Modern Python web framework
- **Pydantic** - Data validation and settings management
- **Supabase** - PostgreSQL database and auth
- **Uvicorn** - ASGI server

## Getting Started

### Prerequisites

- **Node.js** 20 or 22 (CI uses 20)
- **Python** 3.14 or higher
- **Supabase Account** (for database and auth)

### 1. Clone the Repository

```bash
git clone https://github.com/ChristopherTablasDeLaCruz/hangultype.git
cd hangultype
```

### 2. Frontend Setup

```bash
# Navigate to client directory
cd client

# Install dependencies
npm install

# Create environment file
touch .env.local

# Add your environment variables to .env.local
# NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
# NEXT_PUBLIC_API_URL=http://localhost:8000
# NEXT_PUBLIC_ATTEMPTS_V2=false  # enable after the database and API rollout

# Run development server
npm run dev
```

Frontend will be available at **http://localhost:3000**

### 3. Backend Setup

```bash
# Navigate to server directory (from project root)
cd server

# Create virtual environment
python3.14 -m venv venv

# Activate virtual environment
# macOS/Linux:
source venv/bin/activate
# Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create environment file
touch .env

# Add your environment variables to .env
# SUPABASE_URL=your_supabase_url
# SUPABASE_KEY=your_supabase_service_key
# CORS_ORIGINS=http://localhost:3000,https://hangultype.vercel.app

# Run the server
python -m uvicorn app.main:app --reload --port 8000
```

Backend API will be available at **http://localhost:8000**

### 4. Database Setup

Create the following tables in your Supabase project:

```sql
-- Lessons table
CREATE TABLE lessons (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  phase TEXT NOT NULL,
  unit INTEGER NOT NULL,
  lesson_number INTEGER NOT NULL,
  difficulty INTEGER NOT NULL,
  order_index INTEGER NOT NULL,
  content_json JSONB NOT NULL
);

-- Attempts table
CREATE TABLE attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  lesson_id TEXT NOT NULL REFERENCES lessons(id),
  wpm INTEGER NOT NULL,
  accuracy NUMERIC(5,2) NOT NULL,
  duration_seconds NUMERIC(8,2) NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- The API uses a server-only service key. Browser clients go through FastAPI.
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX attempts_verified_user_history ON attempts (user_id, created_at, id)
  WHERE verified;

-- Example for a new, empty development database
INSERT INTO lessons
  (id, title, description, phase, unit, lesson_number, difficulty, order_index, content_json)
VALUES
  ('1.1.1', 'Right-hand vowels', 'Two basic vowels', 'foundation', 1, 1, 1, 0,
   '{"targetText":"ㅗ ㅓ ㅗ ㅓ","instructions":"Separate each vowel with a space.","focusKeys":["ㅗ","ㅓ"]}'),
  ('2.1.1', 'Combining strokes', 'Vowels, finals and syllable boundaries', 'syllables', 1, 1, 2, 1,
   '{"targetText":"과 닭 하나 일기","instructions":"Follow the hints for each syllable.","focusKeys":[]}');
```

Keep the Supabase service key in `server/.env` only. Review policies and grants separately for existing databases. Public lesson data comes from `GET /lessons`. Only include public curriculum content in `content_json`. The [150-lesson candidate and read-only preview](curriculum/README.md) are separate from deployed lesson data.

## 📁 Project Structure

```
hangultype/
├── client/                 # Next.js frontend
│   ├── src/
│   │   ├── app/           # App router pages
│   │   │   ├── lessons/   # Lesson selection
│   │   │   ├── practice/  # Main typing practice
│   │   │   └── profile/   # User statistics
│   │   ├── components/    # React components
│   │   │   ├── practice/  # Practice-specific components
│   │   │   └── ErrorBoundary.tsx
│   │   ├── context/       # React context providers
│   │   │   └── AuthContext.tsx
│   │   ├── hooks/         # Custom React hooks
│   │   ├── lib/           # Utilities and API client
│   │   ├── types/         # TypeScript type definitions
│   │   └── utils/         # Helper functions
│   │       ├── korean/    # Korean typing engine
│   │       └── typing/    # Text processing
│   └── package.json
│
└── server/                # FastAPI backend
    ├── app/
    │   ├── main.py        # API routes
    │   ├── models.py      # Pydantic models
    │   └── dependencies.py # Dependency injection
    └── requirements.txt
```

## Testing the App

### Automated checks

With dependencies already installed, run these from the repository root. The server test suite needs the dev dependencies from `server/pyproject.toml`. Tests use mock database and auth responses. The standard Next build uses Google Fonts and needs the client environment above.

```bash
(cd client && npm test && npm run lint && ./node_modules/.bin/tsc --noEmit && npm run build)
(cd server && .venv/bin/python -m pytest -q)
```

For the pip-based `venv` setup above, install pytest and httpx in that environment and use `venv/bin/python` instead.

### Health Check

```bash
# Backend health check
curl http://localhost:8000
# Expected: {"status":"ok","message":"HangulType API is running"}

# API documentation
open http://localhost:8000/docs
```

### Manual Testing

1. **Visit** http://localhost:3000
2. **Sign up** or log in with Supabase Auth
3. **Select a lesson** from the lessons page
4. **Practice typing** and watch real-time feedback
5. **View stats** on your profile page

### IME and persistence smoke checks

Use a local test database and a disposable test account. Check desktop two-set input and a phone keyboard separately. Browser text insertion alone cannot reproduce native composition events.

1. Open the **Vowels** warm-up. In the `ㅗ ㅓ` drill, type Latin `h` and Backspace twice. Switch to Korean 2-Set and type `ㅗ`, Space, `ㅓ`. While the final vowel is composing, expect 60% accuracy and 99% done. Press Enter once. The result should stay visible with 60% accuracy and focus on the heading. Tab to Start review and press Enter. Type `ㅗ ㅗ` and confirm the review result also stays visible. Repeat using **Finish line**.
2. For the second sample, check `고 → 과`, `달 → 닭`, `한 → 하나` and `읽 → 일기`. Backspace mid-composition. Confirm hints rewind and completion waits for a commit.
3. Verify one confirmed save appears on the profile. Check review leaves the numbers unchanged, a failed save has visible feedback, and logout clears account progress.
