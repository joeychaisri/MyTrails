# Runner redesign lab

Branch `lab/runner-redesign`, worktree `~/MyTrails-runner-lab` (main app stays in `~/MyTrails`).
Experiment: rebuild the runner side on the Pong Yaeng landing's design language
(`src/views/runner/ds/runner-ds.css`). Nothing here is deployed to mytrails.theingress.co.

Preview: https://joey.theingress.co/mytrails-runner/ (mock data, noindex, no login)

    VITE_BASE=/mytrails-runner/ VITE_DEMO_SHIFT_DAYS=240 npx vite build --outDir ~/mytrails-runner-preview/public --emptyOutDir

- `VITE_DEMO_SHIFT_DAYS` moves mock seed dates forward so there are open/upcoming/past races (`src/lib/demoShift.ts`). Unset = normal seed.
- `node_modules` is a symlink to `~/MyTrails/node_modules`.
- Never run `npm run build` here expecting a preview; use the command above.
- Throw away: remove the Caddy `/mytrails-runner` block (backup `~/backups/Caddyfile.before-mytrails-runner-lab-*`), `git worktree remove ~/MyTrails-runner-lab`, `git branch -D lab/runner-redesign`, delete `~/mytrails-runner-preview`.

Done: home page (`src/views/runner/home/RunnerHome.tsx`). Old `RunnerLandingPage` + calendar view are kept but unrouted.
