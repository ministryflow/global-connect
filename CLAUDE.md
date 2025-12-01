# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
npm run dev          # Start development server (Vite)
npm run build        # Production build
npm run build:dev    # Development build
npm run lint         # Run ESLint
npm run preview      # Preview production build
```

## Project Architecture

**Global Connect** is a youth mentorship management application built for managing children's programs across multiple sites and countries. It uses a role-based access control system with four permission levels: `master_admin`, `country_leader`, `site_leader`, and `mentor`.

### Technology Stack
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, RLS)
- **State Management**: TanStack Query (server state) + React Context (auth)
- **Forms**: React Hook Form + Zod validation
- **Routing**: React Router DOM
- **i18n**: i18next (English/Spanish)

### Database Hierarchy
```
Countries → Sites → Groups → Events/People
                 ↓
              Households → People (unified kids/guardians)
```

### Key Database Entities
- **sites**: Physical program locations with address/contact info
- **groups**: Classes/programs within sites (grade level, schedule, assigned leader)
- **people**: Unified table for children and adults with household relationships
- **events**: Group meetings with attendance tracking and recurrence patterns
- **applications**: Parent submissions for program enrollment
- **user_roles**: Permission system linking users to sites/countries

### Security Architecture
All database operations use Row Level Security (RLS) with role-based access:
- Functions `has_role()`, `user_has_site_access()`, `user_has_group_access()` control data access
- Three admin-only edge functions: create-user, delete-user, update-user-role
- Storage buckets: profile-photos, application-files, group-images

### Component Organization
- `/src/components/ui/` - shadcn/ui components
- `/src/components/{feature}/` - Feature-specific components (events, groups, kids, people, sites, etc.)
- `/src/pages/` - Route components organized by feature
- `/src/integrations/supabase/` - Database client and auto-generated types

### Development Notes
- Path alias `@/` points to `src/`
- TypeScript with relaxed settings (allows implicit any)
- Built on Lovable platform with component tagging enabled
- Uses `bun.lockb` (Bun package manager)
- No test framework configured
- Supabase project ID: `ufutllvrhtmidqnctuax`

### Key Features
- Multi-tenant architecture with role-based access
- Application system for new participant enrollment
- Attendance tracking and reporting
- Event management with recurrence patterns
- Document consent management (photos, observations, agreements)
- Real-time updates via Supabase subscriptions
- Internationalization support