# SKPharma Admin

## GitHub and Cloudflare

- The code lives on GitHub, and Cloudflare Workers builds and deploys it from there. Keep the deployed branch in a working state.
- Do not rewrite pushed history: no force pushes, and no rebasing, amending or squashing of pushed commits.
- Keep secrets out of the repo. `VITE_*` values are visible in the browser; set them as Cloudflare build variables.
- Do not edit `src/routeTree.gen.ts`; it is generated.

## Project architecture

- The admin app is one state-driven screen in the home route; screens live in `src/components/screens` and call the Medi Manage API through `src/lib/api.ts`.
