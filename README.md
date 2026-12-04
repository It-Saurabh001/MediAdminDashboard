# SKPharma Admin

Web dashboard for pharmacy admins: products, stock, orders, customers, suppliers and sales reports.

**Live app**: https://dash.vatss.workers.dev

## Development

You need Node.js and npm.

```sh
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

The app opens at http://localhost:8080. The backend's `CORS_ORIGINS` must include that address.
