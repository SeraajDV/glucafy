# Glucafy

Glucafy is a responsive glucose-reading journal built with Next.js, Clerk and Convex. Log morning and evening readings in mmol/L, add optional notes, and review a 7-, 14- or 30-day trend. The dashboard also shows latest reading, average, and logging consistency. History can be filtered by period and date, edited or deleted, and exported as CSV or a designed, multipage PDF. History and exports show one date per row with morning and evening side by side; extra readings in either slot remain visible. Exports use all readings matching the active history filters, not only the visible page.

Logging consistency is the percentage of distinct morning/evening slots recorded within the selected window, including today; duplicate readings in one slot count once for consistency but all contribute to the average. The chart shows the latest reading per slot and leaves missing days as gaps; history and exports retain every reading. Glucafy does not provide medical advice or interpret glucose targets. The PDF includes a filter summary, average and matching count, and repeated table headings; notes that use unsupported PDF font glyphs are marked in the report.

Run `npm run dev` for local development, `npm run typecheck` and `npm run lint` for static checks, `npm test` for focused tests, and `npm run build` to verify production output.

## Authentication and backend setup

This is a [Convex](https://convex.dev/) project created with [`npm create convex`](https://www.npmjs.com/package/create-convex).

After the initial setup (<2 minutes) you'll have a working full-stack app using:

- Convex as your backend (database, server logic)
- [React](https://react.dev/) as your frontend (web page interactivity)
- [Next.js](https://nextjs.org/) for optimized web hosting and page routing
- [Tailwind](https://tailwindcss.com/) for building great looking accessible UI
- [Clerk](https://clerk.com/) for authentication

## Get started

If you just cloned this codebase and didn't use `npm create convex`, run:

```
npm install
npm run dev
```

If you're reading this README on GitHub and want to use this template, run:

```
npm create convex@latest -- -t nextjs-clerk
```

Then:

1. Open your app. There should be a "Claim your application" button from Clerk in the bottom right of your app.
2. Follow the steps to claim your application and link it to this app.
3. Follow step 3 in the [Convex Clerk onboarding guide](https://docs.convex.dev/auth/clerk#get-started) to create a Convex JWT template.
4. Uncomment the Clerk provider in `convex/auth.config.ts`
5. Paste the Issuer URL as `CLERK_JWT_ISSUER_DOMAIN` to your dev deployment environment variable settings on the Convex dashboard (see [docs](https://docs.convex.dev/auth/clerk#configuring-dev-and-prod-instances))

If you want to sync Clerk user data via webhooks, check out this [example repo](https://github.com/thomasballinger/convex-clerk-users-table/).

## Learn more

To learn more about developing your project with Convex, check out:

- The [Tour of Convex](https://docs.convex.dev/get-started) for a thorough introduction to Convex principles.
- The rest of [Convex docs](https://docs.convex.dev/) to learn about all Convex features.
- [Stack](https://stack.convex.dev/) for in-depth articles on advanced topics.

## Join the community

Join thousands of developers building full-stack apps with Convex:

- Join the [Convex Discord community](https://convex.dev/community) to get help in real-time.
- Follow [Convex on GitHub](https://github.com/get-convex/), star and contribute to the open-source implementation of Convex.
