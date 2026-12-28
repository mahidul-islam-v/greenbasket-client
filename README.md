# GreenBasket Client

GreenBasket is a grocery marketplace and delivery app. Shoppers can find local products, place orders and track deliveries. Store managers run their assigned stores, and administrators oversee manager accounts and payment transactions.

- **Live site** · Pending deployment
- **Client GitHub repository** · URL pending confirmation
- **Server GitHub repository** · URL pending confirmation

## Features

- Browse featured groceries and active offers. Search the shop, sort and paginate results, and filter by category, store, price or availability.
- Open product details after signing in. The login flow returns shoppers to the selected product. Email sign-in uses Better Auth, with Google sign-in and password recovery available when configured on the server.
- Use one customer cart grouped by store, with a separate checkout for each store. Review delivery details and BDT totals, choose cash on delivery or hosted SSLCommerz when the checkout quote offers it, and track payment and delivery separately. Customers can cancel eligible orders.
- View API-backed dashboard metrics and manage your profile. Assigned managers can add, edit or delete products, upload photos when configured, and update fulfilment. Administrators can assign stores, activate or deactivate managers, and filter transactions by payment status.
- Ask the grocery assistant for meal ideas, shopping lists and product substitutions. The server uses Gemini when configured and can return catalogue suggestions when Gemini is unavailable.

## Routes

| Access | Routes |
| --- | --- |
| Public | `/`, `/shop`, `/login`, `/register`, `/forgot-password`, `/reset-password` |
| Signed in | `/products/:id`, `/dashboard`, `/dashboard/profile` |
| Customer | `/cart`, `/checkout?store=<storeId>`, `/orders/:id`, `/dashboard/orders` |
| Active manager with an assigned store | `/dashboard/my-store`, `/dashboard/my-store/add`, `/dashboard/my-store/:id/edit`, `/dashboard/manage-orders`, `/dashboard/manage-orders/:id` |
| Administrator | `/dashboard/managers`, `/dashboard/transactions`, `/dashboard/transactions/:id` |

In My Store, **Add product** opens `/dashboard/my-store/add`. Each inventory row’s **Edit** link opens `/dashboard/my-store/:id/edit` for that product.

## npm packages

| Purpose | Packages |
| --- | --- |
| UI and routing | `react`, `react-dom`, `react-router-dom` |
| Sessions | `better-auth` |
| Icons, motion and notifications | `lucide-react`, `motion`, `sonner` |
| Fonts | `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/inter` |
| Build, styling tools and tests | `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `vitest`, `@types/react`, `@types/react-dom` |

## Run locally on Windows

Start the GreenBasket server using its README. From the client repository in PowerShell, use Node.js 24.x and npm.

```powershell
node --version
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open <http://localhost:5173>. Vite forwards `/api` to `http://127.0.0.1:3000`. The [.env.example](.env.example) template leaves `VITE_API_URL` blank. Keep it blank in your local `.env` to use the proxy. When the development API signals catalogue preview mode, Home and Shop can show sample products. Sign-in and checkout require the API and a configured database. The server’s `/api/v1/ready` endpoint verifies a transactional database read for deployment readiness. The preview remains available with an offline database in development.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

The build writes static assets to `dist/`. `VITE_API_URL` is a public build-time setting. Use a blank value for the shared origin or an HTTPS API origin on the same site if hosting it separately, with `CLIENT_ORIGIN` set to the browser origin on the server. Rebuild after changing the client setting. Keep provider keys and database credentials on the server.

## Deployment checks

1. Serve `dist/` and the API under one public HTTPS origin and leave `VITE_API_URL` blank. Set the server’s `CLIENT_ORIGIN` and `BETTER_AUTH_URL` to that origin. Forward `/api/auth` and `/api/v1` to the server before applying the SPA fallback to `index.html`. Serve static files directly and allow React Router to render its 404 page for unknown client routes.
2. Open `/shop` directly and refresh it. Open a real product URL while signed out and check the return after login. While signed in, reload a private product or dashboard URL and confirm the session survives without a login redirect. With an assigned manager, open Add product and a real inventory Edit link, then reload both routes.
3. Add items from two stores with a test customer. Place a cash-on-delivery order for one store and confirm the other store’s items stay in the cart. With SSLCommerz sandbox configured, test success, failure and cancellation. Confirm provider callbacks reach the API and browser returns open the order result with the expected payment status. With the gateway unconfigured, confirm Online payment is disabled and cash on delivery works. If availability changes during checkout, verify that the shopper reviews and confirms again. After an interrupted submission, use **View order status** to recover the prior checkout.
4. Check the dashboard for each role. Confirm Google sign-in, password reset and photo uploads if configured. Try the grocery assistant on mobile and desktop and check the catalogue response when Gemini or its daily budget is unavailable. The shared UTC Gemini budget survives API restarts. Assistant minute limits are per account or guest browser and per resolved address. Proxy trust is configured on the server.

## Stock and payment operations

- If product stock changes after a manager opens the edit form, the save reports a conflict. Reload the product and check the latest available stock before saving again.
- In Admin → Transactions, eligible SSLCommerz risk reviews have a **Release stock hold** action. Confirm with SSLCommerz that it captured no funds before entering the case reference and releasing the hold. The action returns stock, cancels delivery, keeps the payment under review and adds an audit entry. The customer can start another checkout.

## Known limitations

- Online payment depends on server configuration, an eligible total and a working SSLCommerz session. The checkout explains unavailable online payment and leaves cash on delivery available.
- Some unresolved payment reviews still need follow-up. The release action is available only for eligible expired holds.

Deployment and live provider checks are pending. For assignment submission, include the live site and both GitHub repository URLs. Provide the admin and store manager credentials privately.
