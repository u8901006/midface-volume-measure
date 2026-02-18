# Built With

## Languages

| Language | Usage |
|----------|-------|
| **JavaScript (ES6+)** | Core application logic, modules, async/await patterns |
| **HTML5** | Semantic markup, Canvas API, Video elements |
| **CSS3** | Styling, animations, responsive design |
| **SQL** | Supabase database schema, RLS policies |

## Frameworks & Libraries

### Frontend

| Technology | Purpose |
|------------|---------|
| **[MediaPipe Face Mesh](https://developers.google.com/mediapipe/solutions/vision/face_mesh)** | 468-point facial landmark detection |
| **[Chart.js](https://www.chartjs.org/)** | Trend visualization, weight tracking charts |
| **[TailwindCSS](https://tailwindcss.com/)** | Utility-first CSS framework (via CDN) |
| **[Supabase JS Client](https://supabase.com/docs/reference/javascript/introduction)** | Authentication, database, storage operations |

### Browser APIs

| API | Usage |
|-----|-------|
| **WebRTC / getUserMedia** | Camera access, video feed capture |
| **Canvas 2D API** | Landmark visualization, overlay rendering |
| **IndexedDB API** | Local data persistence |
| **Web Speech API** | Voice guidance (speechSynthesis) |
| **Fetch API** | HTTP requests to Supabase |

## Cloud Services

### Backend (Supabase)

| Service | Description |
|---------|-------------|
| **[Supabase Auth](https://supabase.com/auth)** | Email/password & Google OAuth authentication |
| **[Supabase Database](https://supabase.com/database)** | PostgreSQL with Row Level Security |
| **[Supabase Storage](https://supabase.com/storage)** | Image storage with public URLs |

### Hosting

| Platform | Purpose |
|----------|---------|
| **[Vercel](https://vercel.com)** | Static site hosting, automatic deployments, environment variables |

## Databases

| Database | Location | Purpose |
|----------|----------|---------|
| **IndexedDB** | Client-side (browser) | Offline-first local storage |
| **PostgreSQL** | Supabase Cloud | User data sync, authentication |

### Database Schema

```sql
-- Measurements table
CREATE TABLE measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  metrics JSONB NOT NULL,
  pose JSONB,
  is_baseline BOOLEAN DEFAULT FALSE,
  image_url TEXT
);

-- Weight tracking table
CREATE TABLE weight_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  weight DECIMAL(5,2) NOT NULL,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Storage bucket for images
INSERT INTO storage.buckets (id, name, public)
VALUES ('measurements', 'measurements', true);
```

## Development Tools

| Tool | Usage |
|------|-------|
| **npm** | Package management, scripts |
| **Git** | Version control |
| **GitHub** | Repository hosting |
| **serve** | Local development server |

## Architecture Pattern

```
┌──────────────────────────────────────────────┐
│           Static Frontend (Vercel)           │
│  HTML + CSS + JavaScript (No build step)     │
└────────────────────┬─────────────────────────┘
                     │
         ┌───────────┴───────────┐
         ▼                       ▼
┌─────────────────┐    ┌─────────────────────┐
│   IndexedDB     │    │  Supabase (Cloud)   │
│   (Offline)     │    │  • Auth             │
│                 │◄──►│  • PostgreSQL       │
└─────────────────┘    │  • Storage          │
                       └─────────────────────┘
```

## Key Features by Technology

| Feature | Technology |
|---------|------------|
| Face Detection | MediaPipe Face Mesh |
| Volume Calculation | Custom JavaScript algorithms |
| Data Persistence | IndexedDB + Supabase |
| Real-time Camera | WebRTC |
| Charts | Chart.js |
| Voice Guidance | Web Speech API |
| Multi-language | Custom i18n module |
| Authentication | Supabase Auth |
| Image Storage | Supabase Storage |
| Deployment | Vercel |

## Performance Optimizations

- **CDN Loading**: TailwindCSS, MediaPipe, Chart.js loaded from CDN
- **No Build Step**: Vanilla JS means no bundler overhead
- **Lazy Initialization**: MediaPipe loads only when needed
- **Local-First**: IndexedDB enables full offline functionality
- **Image Compression**: Captured photos compressed before storage

## Browser Compatibility

| Feature | Chrome | Firefox | Safari | Edge |
|---------|--------|---------|--------|------|
| Camera API | ✅ | ✅ | ✅ | ✅ |
| IndexedDB | ✅ | ✅ | ✅ | ✅ |
| MediaPipe | ✅ | ✅ | ✅ | ✅ |
| Speech API | ✅ | ⚠️ | ✅ | ✅ |

---

## Complete Tech Stack Summary

```
Frontend:     JavaScript, HTML5, CSS3
Styling:      TailwindCSS (CDN)
ML/Vision:    MediaPipe Face Mesh
Charts:       Chart.js
Storage:      IndexedDB (local), PostgreSQL (cloud)
Backend:      Supabase (Auth, DB, Storage)
Hosting:      Vercel
Auth:         Supabase Auth (Email, Google OAuth)
APIs:         WebRTC, Web Speech, Canvas, IndexedDB
```
