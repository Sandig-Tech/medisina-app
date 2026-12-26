# Medisina web app

The customer, pharmacist, and driver PWAs live here. Use the monorepo root for setup and commands.

### Windows (PowerShell)

```powershell
npm.cmd install
npm.cmd run dev:web
```

### macOS / Linux

```bash
npm install
npm run dev:web
```

The app requires Supabase configuration to sign in and open a role workspace. Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, it shows setup instructions. Copy `.env.example` for the variable list. Vite proxies `/api` to the API on port 8787, so leave `VITE_API_URL` empty locally. Restart `dev:web` after changing env values.

Read the root [`CONTEXT.md`](../../CONTEXT.md) for project routing. See [`docs/workflows/run-the-app.md`](../../docs/workflows/run-the-app.md) for API setup, account approval, and verification commands.